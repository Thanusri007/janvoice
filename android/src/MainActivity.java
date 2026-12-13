package org.janvoice.assist;

import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.location.*;
import android.media.*;
import android.net.Uri;
import android.os.*;
import android.speech.tts.TextToSpeech;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import com.google.android.gms.auth.api.identity.GetPhoneNumberHintIntentRequest;
import com.google.android.gms.auth.api.identity.Identity;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;

public final class MainActivity extends Activity {
    static native long boot(android.content.res.AssetManager assets);
    static native byte[] decode(long model,short[] samples,String lang);
    static native void release(long model);
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private final ExecutorService locator=Executors.newSingleThreadExecutor();
    private final Handler ui=new Handler(Looper.getMainLooper());
    private FrameLayout root;
    private WebView shell,portal;
    private TextToSpeech voice;
    private final ExecutorService narration=Executors.newSingleThreadExecutor();
    private String currentVoice="";
    private boolean firstCleanup=true;
    private Account account;
    private ComplaintClient complaints;
    private PersonalStore personal;
    private final ExecutorService files=Executors.newSingleThreadExecutor();
    private boolean covered;
    private android.net.ConnectivityManager network;
    private final android.net.ConnectivityManager.NetworkCallback online=new android.net.ConnectivityManager.NetworkCallback(){
        public void onAvailable(android.net.Network n){ui.post(()->event("network","on"));}
        public void onLost(android.net.Network n){ui.post(()->event("network","off"));}
    };
    private boolean remembered,permissionPending;
    private boolean phoneHintPending;
    private boolean locating,locationPermissionPending;
    private int locationGeneration;
    private LocationManager locationManager;
    private CancellationSignal locationCancellation;
    private LocationListener locationListener;
    private String language="te";
    private int inspection,pickerPage;
    private volatile boolean easy;
    private ValueCallback<Uri[]> fileResult;
    private int layoutWidth;
    private boolean expanded;
    private void fitPortal(){
        if(portal==null || !safe(portal.getUrl()) || layoutWidth<=0)return;
        float logical=layoutWidth/getResources().getDisplayMetrics().density;
        int cssWidth=expanded?Math.max(easy?360:480,Math.round(logical)):(lowMemoryDevice?1024:1280);
        float zoom=logical/cssWidth;
        portal.evaluateJavascript("(()=>{if(!document.head)return;let m=document.querySelector('meta[name=viewport]');"+
            "if(!m){m=document.createElement('meta');m.name='viewport';document.head.append(m)}"+
            "const target='width="+cssWidth+", initial-scale="+zoom+", minimum-scale="+zoom+", maximum-scale=5, user-scalable=yes';"+
            "if(m.content===target)return;m.content=target;requestAnimationFrame(()=>document.querySelector('[data-jv-field]')?.scrollIntoView({block:'center'}))})()",null);
    }
    private JSONObject services;
    private String helper,service,entry,state,pendingLocale,pendingPrompt;
    // Only the speech executor creates, uses and releases this pointer.
    private long model;
    private boolean lowMemoryDevice;
    private final Runnable discardSpeech = () -> {
        if (!worker.isShutdown()) worker.execute(() -> {
            if (model != 0) {
                release(model);
                model = 0;
            }
        });
    };
    private boolean ttsReady,ttsFailed,foreground,loading,busy,loadFailed;
    private volatile int generation;
    private int page;
    private volatile boolean recording;
    private final DeviceSpeech deviceSpeech=new DeviceSpeech();

    String asset(String file) throws IOException {
        try (InputStream stream=getAssets().open(file); ByteArrayOutputStream data=new ByteArrayOutputStream()) {
            byte[] buf=new byte[8192];
            int n;
            while((n=stream.read(buf))!=-1)data.write(buf,0,n);
            return data.toString("UTF-8");
        }
    }
    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        deviceSpeech.init(this);
        android.app.ActivityManager manager=getSystemService(android.app.ActivityManager.class);
        android.app.ActivityManager.MemoryInfo memory=new android.app.ActivityManager.MemoryInfo();
        manager.getMemoryInfo(memory);
        lowMemoryDevice=manager.isLowRamDevice() || memory.totalMem<=4L*1024*1024*1024;
        easy=getPreferences(MODE_PRIVATE).getBoolean("easy",false);
        try {
            services=new JSONObject(asset("services.json"));
            helper=asset("assist.js");
        } catch(Exception e){ throw new IllegalStateException("Missing packaged application resources",e); }
        root=new FrameLayout(this);
        root.setBackgroundColor(0xff101514);
        setContentView(root);
        account=new Account(this,this::event);
        complaints=new ComplaintClient(this,files,this::event);
        personal=new PersonalStore(this,account,files,this::event);
        network=getSystemService(android.net.ConnectivityManager.class);
        network.registerDefaultNetworkCallback(online);
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v,i)->{
                android.graphics.Insets b=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(b.left,b.top,b.right,b.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        shell=new WebView(this);
        shell.setBackgroundColor(0xff101514);
        root.addView(shell,new FrameLayout.LayoutParams(-1,-1));
        configure(shell);
        shell.getSettings().setBlockNetworkLoads(true);
        shell.addJavascriptInterface(new LocalBridge(),"Jan");
        shell.setWebViewClient(new WebViewClient(){
            @Override public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail detail){
                if(view==shell){
                    root.removeView(view);shell=null;view.destroy();
                    if(!isFinishing())recreate();
                }
                return true;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return true;}
        });
        voice=new TextToSpeech(this,status->ui.post(()->{
            ttsReady=status==TextToSpeech.SUCCESS;
            ttsFailed=!ttsReady;
            if(pendingPrompt!=null)speak(pendingLocale,pendingPrompt);
        }));
        shell.loadUrl("file:///android_asset/index.html");
    }
    private void configure(WebView w){
        WebSettings s=w.getSettings();
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setJavaScriptEnabled(true);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setGeolocationEnabled(false);
    }
    private void event(String name,String data){
        if(!isDestroyed() && shell!=null)
            shell.evaluateJavascript("window.receive&&window.receive("+JSONObject.quote(name)+","+JSONObject.quote(data)+")",null);
    }
    private void speak(String lang,String prompt){
        pendingPrompt=prompt;pendingLocale=lang;
        if(ttsFailed){event("noVoice",lang);return;}
        if(!ttsReady || !foreground)return;
        pendingPrompt=null;
        int request=generation;
        if(narration.isShutdown())return;
        narration.execute(()->{
            if(request!=generation)return;
            try{
                if(!lang.equals(currentVoice)){
                    if(voice.setLanguage(Locale.forLanguageTag(lang+"-IN"))<0)throw new IllegalStateException();
                    currentVoice=lang;
                }
                voice.setSpeechRate(easy?0.80f:1.0f);
                if(request==generation&&voice.speak(prompt,TextToSpeech.QUEUE_FLUSH,null,"help")==TextToSpeech.ERROR)
                    throw new IllegalStateException();
            }catch(RuntimeException error){
                currentVoice="";
                ui.post(()->{if(request==generation)event("noVoice",lang);});
            }
        });
    }
    private void cancel(){
        deviceSpeech.cancel();
        generation++;
        recording=false;
        pendingPrompt=null;
        if(ttsReady&&!narration.isShutdown())narration.execute(()->voice.stop());
    }
    private void mic(String lang,String task){
        if(busy||!foreground){event("idle","");return;}
        if(checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED){
            pendingLocale=lang;
            requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO},1);
            return;
        }
        cancel();
        int id=generation;
        if(deviceSpeech.start(lang,task,options->{
            if(id!=generation||!foreground)return;
            if("state".equals(task))event("stateOptions",new JSONArray(options).toString());
            else event("result",options.isEmpty()?"":options.get(0));
        })){
            event("listening","");return;
        }
        ui.removeCallbacks(discardSpeech);
        recording=busy=true;
        worker.execute(()->{
            String spoken="";
            boolean initializing=false;
            try {
                short[] pcm=capture(id);
                if(pcm.length>0 && id==generation){
                    ui.post(()->{if(id==generation)event("decoding","");});
                    if(model==0){
                        initializing=true;
                        System.loadLibrary("janvoice");
                        model=boot(getAssets());
                    }
                    if(model==0)throw new IllegalStateException("Whisper unavailable");
                    initializing=false;
                    // Keep input, rendering and audio callbacks ahead of CPU-heavy inference.
                    int tid=android.os.Process.myTid();
                    int priority=android.os.Process.getThreadPriority(tid);
                    byte[] bytes;
                    try{
                        if(lowMemoryDevice)android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_BACKGROUND);
                        bytes=id==generation?decode(model,pcm,lang+":"+task):null;
                    } finally {
                        if(lowMemoryDevice)android.os.Process.setThreadPriority(priority);
                    }
                    if(bytes!=null)spoken=new String(bytes,StandardCharsets.UTF_8).trim();
                }
            }catch(Exception|LinkageError failure){
                if(initializing || failure instanceof LinkageError)spoken=null;
            }
            String result=spoken;

            ui.post(()->{
                recording=busy=false;
                if(!isDestroyed())ui.postDelayed(discardSpeech,lowMemoryDevice?45000:120000);
                if(id==generation)event(result==null?"modelError":"result",result==null?"":result);
                else event("idle","");
            });
        });
    }
    private short[] capture(int id){
        int channel=AudioFormat.CHANNEL_IN_MONO,encoding=AudioFormat.ENCODING_PCM_16BIT;
        int size=Math.max(8192,AudioRecord.getMinBufferSize(16000,channel,encoding));
        AudioRecord input=new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION,16000,channel,encoding,size);
        short[] pcm=new short[16000*20];
        int used=0,quiet=0,loud=0;
        try {
            input.startRecording();
            if(input.getRecordingState()!=AudioRecord.RECORDSTATE_RECORDING)return new short[0];
            ui.post(()->{if(id==generation)event("listening","");});
            while(recording && used<pcm.length){
                int n=input.read(pcm,used,Math.min(800,pcm.length-used));
                if(n<=0)break;
                double power=0;
                for(int i=used;i<used+n;i++)power+=(double)pcm[i]*pcm[i];
                used+=n;
                if(power/n>190*190){loud+=n;quiet=0;}else quiet+=n;
                if(loud>=1600 && quiet>=(easy?35200:14400))break;
                if(loud<1600 && used>=(easy?160000:96000))break;
            }
        } finally { input.release(); }
        if(loud<1600)return new short[0];
        return Arrays.copyOf(pcm,used-Math.max(0,quiet-4000));
    }
    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results){
        super.onRequestPermissionsResult(code,permissions,results);
        if(code==2){
            if(!locationPermissionPending)return;
            locationPermissionPending=false;
            if(checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED ||
                checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED){
                startLocation();
            }else event("locationError","permission");
        } else if(code==1 && results.length>0 && results[0]==PackageManager.PERMISSION_GRANTED){
            permissionPending=true;
            if(foreground)resumePermission();
        } else event("denied","");
    }
    private void locate(){
        if(locating)return;
        boolean coarse=checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED;
        boolean fine=checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED;
        if(!coarse&&!fine){
            locationPermissionPending=true;
            requestPermissions(new String[]{android.Manifest.permission.ACCESS_COARSE_LOCATION,android.Manifest.permission.ACCESS_FINE_LOCATION},2);
            return;
        }
        startLocation();
    }
    private void phoneHint(){
        if(phoneHintPending)return;
        phoneHintPending=true;
        GetPhoneNumberHintIntentRequest request=GetPhoneNumberHintIntentRequest.builder().build();
        Identity.getSignInClient(this).getPhoneNumberHintIntent(request)
            .addOnSuccessListener(pending->{
                if(isDestroyed()){phoneHintPending=false;return;}
                try{startIntentSenderForResult(pending.getIntentSender(),75,null,0,0,0);}
                catch(Exception error){phoneHintPending=false;event("phoneHint","");}
            })
            .addOnFailureListener(error->{phoneHintPending=false;event("phoneHint","");});
    }
    private void startLocation(){
        if(locating||isDestroyed())return;
        try{
            locating=true;
            int request=++locationGeneration;
            locationManager=getSystemService(LocationManager.class);
            if(locationManager==null){finishLocationError(request,"unavailable");return;}
            String provider=LocationManager.NETWORK_PROVIDER;
            if(!locationManager.isProviderEnabled(provider))provider=LocationManager.GPS_PROVIDER;
            if(!locationManager.isProviderEnabled(provider)){finishLocationError(request,"disabled");return;}
            event("locating","");
            ui.postDelayed(()->finishLocationError(request,"timeout"),18000);
            if(Build.VERSION.SDK_INT>=30){
                locationCancellation=new CancellationSignal();
                locationManager.getCurrentLocation(provider,locationCancellation,ui::post,location->acceptLocation(request,location));
            }else{
                locationListener=new LocationListener(){
                    @Override public void onLocationChanged(Location location){acceptLocation(request,location);}
                    @Override public void onProviderDisabled(String name){finishLocationError(request,"disabled");}
                };
                locationManager.requestSingleUpdate(provider,locationListener,Looper.getMainLooper());
            }
        }catch(SecurityException|IllegalArgumentException ex){finishLocationError(locationGeneration,"permission");}
    }
    private void acceptLocation(int request,Location location){
        if(!locating||request!=locationGeneration)return;
        if(location==null){finishLocationError(request,"unavailable");return;}
        stopLocationRequest();
        locator.execute(()->{
            JSONObject result=new JSONObject();
            try{
                result.put("latitude",location.getLatitude());result.put("longitude",location.getLongitude());
                if(Geocoder.isPresent()){
                    Geocoder geocoder=new Geocoder(this,Locale.ENGLISH);
                    List<Address> list=geocoder.getFromLocation(location.getLatitude(),location.getLongitude(),1);
                    if(list!=null&&!list.isEmpty()){
                        Address a=list.get(0);
                        result.put("state",a.getAdminArea()==null?"":a.getAdminArea());
                        result.put("district",a.getSubAdminArea()==null?"":a.getSubAdminArea());
                        result.put("city",firstNonEmpty(a.getLocality(),a.getSubLocality(),a.getSubAdminArea(),a.getFeatureName()));
                        result.put("address",a.getMaxAddressLineIndex()>=0?a.getAddressLine(0):"");
                    }
                }
                if(!result.has("state"))result.put("state","");
                if(!result.has("district"))result.put("district","");
                if(!result.has("city"))result.put("city","");
                if(!result.has("address"))result.put("address","");
                ui.post(()->{
                    if(request!=locationGeneration||isDestroyed())return;
                    locating=false;event("location",result.toString());
                });
            }catch(Exception ex){
                ui.post(()->finishLocationError(request,"geocode"));
            }
        });
    }
    private String firstNonEmpty(String... values){
        for(String value:values)if(value!=null&&!value.trim().isEmpty())return value;
        return "";
    }
    private void finishLocationError(int request,String reason){
        if(!locating||request!=locationGeneration)return;
        stopLocationRequest();locating=false;locationGeneration++;
        event("locationError",reason);
    }
    private void stopLocationRequest(){
        if(locationCancellation!=null){locationCancellation.cancel();locationCancellation=null;}
        if(locationManager!=null&&locationListener!=null){try{locationManager.removeUpdates(locationListener);}catch(SecurityException ignored){} locationListener=null;}
    }
    private void resumePermission(){
        if(!permissionPending)return;
        permissionPending=false;
        ui.post(()->event("permission",""));
    }
    private final class LocalBridge {
        @JavascriptInterface public void send(String action,String a,String b) {
            ui.post(()->{
                if(isDestroyed())return;
                switch(action){
                    case "exit":finish();break;
                    case "easy":
                        easy=Boolean.parseBoolean(a);
                        getPreferences(MODE_PRIVATE).edit().putBoolean("easy",easy).apply();break;
                    case "cover":
                        covered=a.equals("yes");
                        if(portal!=null)portal.setVisibility(covered?View.INVISIBLE:View.VISIBLE);
                        break;
                    case "personal":personal.handle(a,b);break;
                    case "externalTrack":
                        try {startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW,android.net.Uri.parse(services.getJSONObject("trackPan").getString("url"))));}
                        catch(Exception unavailable){event("personalError","tracker");}
                        break;
                    case "init":
                        event("network",network.getActiveNetwork()==null?"off":"on");
                        event("easy",Boolean.toString(easy));
                        account.publish();
                        event("ready","voice");break;
                    case "auth":if(portal==null)account.toggle();break;
                    case "forget":if(portal==null)account.remove(a);break;
                    case "language":cancel();language=a;deviceSpeech.prepare(a);break;
                    case "locate":if(portal==null)locate();break;
                    case "cancelLocation":
                        locationGeneration++;locating=false;locationPermissionPending=false;stopLocationRequest();break;
                    case "registryList":if(portal==null)complaints.request(false,a);break;
                    case "complaintPhoto":pickComplaintPhoto(a,b);break;
                    case "shareReceipt":
                        if(portal==null && !a.isEmpty() && a.length()<10000){
                            Intent share=new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,a);
                            try{startActivity(Intent.createChooser(share,null));}
                            catch(ActivityNotFoundException ignored){}
                        }
                        break;
                    case "registrySend":if(portal==null)complaints.request(true,a);break;
                    case "phoneHint":phoneHint();break;
                    case "internetSettings":
                        try{startActivity(new Intent(android.provider.Settings.Panel.ACTION_INTERNET_CONNECTIVITY));}
                        catch(ActivityNotFoundException ignored){}
                        break;
                    case "settings":
                        try{startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                            Uri.parse("package:"+getPackageName())));}catch(ActivityNotFoundException ignored){}
                        break;
                    case "ttsSettings":
                        try{startActivity(new Intent("com.android.settings.TTS_SETTINGS"));}catch(ActivityNotFoundException ignored){}
                        break;
                    case "say":speak(a,b);break;
                    case "mic":mic(a,b);break;
                    case "stop":recording=false;deviceSpeech.stop();break;
                    case "silence":cancel();break;
                    case "open":open(a,b);break;
                    case "box":position(a);break;
                    case "inspect":case "watch":case "fill":case "skip":case "next":case "setup":inspect(action,a,b);break;
                    case "external":
                        if(entry!=null)try{ startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(entry))); }
                        catch(ActivityNotFoundException e){event("error","");}
                        break;
                    case "dial":
                        if("civic-odisha".equals(service)&&"1929".equals(a))try{
                            startActivity(new Intent(Intent.ACTION_DIAL,Uri.parse("tel:1929")));
                        }catch(ActivityNotFoundException ignored){}
                        break;
                    case "back":if(portal!=null && portal.canGoBack())portal.goBack();break;
                    case "hidePortal":if(portal!=null)portal.setVisibility(View.INVISIBLE);break;
                    case "close":closePortal();break;
                }
            });
        }
    }
    private void position(String box){
        if(portal==null || shell.getWidth()==0)return;
        try{
            JSONArray arr=new JSONArray(box);
            double ratio=shell.getWidth()/arr.getDouble(4);
            int width=(int)Math.round(arr.getDouble(2)*ratio),height=(int)Math.round(arr.getDouble(3)*ratio);
            if(width<=0||height<=0)return;
            boolean resize=layoutWidth!=width||expanded!=arr.optBoolean(5);
            layoutWidth=width;expanded=arr.optBoolean(5);
            FrameLayout.LayoutParams p=new FrameLayout.LayoutParams(width,height);
            p.leftMargin=(int)Math.round(arr.getDouble(0)*ratio);
            p.topMargin=(int)Math.round(arr.getDouble(1)*ratio);
            FrameLayout.LayoutParams old=(FrameLayout.LayoutParams)portal.getLayoutParams();
            if(old.width!=width||old.height!=height||p.leftMargin!=old.leftMargin||p.topMargin!=old.topMargin)portal.setLayoutParams(p);
            if(resize)fitPortal();
        }catch(JSONException ignored){}
    }
    private boolean safe(String url){
        if(url==null||entry==null)return false;
        Uri u=Uri.parse(url);
        if(!"https".equals(u.getScheme()))return false;
        if(Uri.parse(entry).getAuthority().equals(u.getAuthority()))return true;
        if("myaadhaar.uidai.gov.in".equals(Uri.parse(entry).getAuthority())
                && "myaadhaarbeta.uidai.gov.in".equals(u.getAuthority()))return true;
        if("centre".equals(service)&&"bhuvan-app3.nrsc.gov.in".equals(u.getAuthority()))return true;
        String host=u.getHost()==null?"":u.getHost().toLowerCase(Locale.ROOT);
        if(!service.startsWith("civic-"))return false;
        switch(service){
            case "civic-ghmc":return host.equals("ghmc.gov.in")||host.endsWith(".ghmc.gov.in");
            case "civic-gwmc":return host.equals("gwmc.gov.in")||host.endsWith(".gwmc.gov.in");
            case "civic-telangana":return host.equals("cgg.gov.in")||host.endsWith(".cgg.gov.in");
            case "civic-haryana":return host.equals("ulbharyana.gov.in")||host.endsWith(".ulbharyana.gov.in");
            case "civic-dhanbad":return host.equals("dmcdhanbad.com")||host.endsWith(".dmcdhanbad.com");
            case "civic-chennai":return host.equals("chennaicorporation.gov.in")||host.endsWith(".chennaicorporation.gov.in");
            case "civic-ap":return host.equals("ap.gov.in")||host.endsWith(".ap.gov.in");
            case "civic-south-power":return host.equals("tgsouthernpower.org")||host.endsWith(".tgsouthernpower.org");
            case "civic-north-power":return host.equals("tgnpdcl.com")||host.endsWith(".tgnpdcl.com");
            case "civic-odisha":return host.equals("saharsathi.odisha.gov.in");
            case "civic-chhattisgarh":return host.equals("nidaan.cg.gov.in")||host.endsWith(".nidaan.cg.gov.in");
            case "civic-national":return host.equals("pgportal.gov.in")||host.endsWith(".pgportal.gov.in");
            default:return false;
        }
    }
    private void open(String id,String region){
        JSONObject item=services.optJSONObject(id);
        if(item==null)return;
        closePortal(false);
        service=id;entry=item.optString("url");state=region;remembered=false;
        WebView w=new WebView(this);
        portal=w;configure(w);w.setBackgroundColor(android.graphics.Color.WHITE);if(covered)w.setVisibility(View.INVISIBLE);
        WebSettings settings=w.getSettings();
        settings.setBlockNetworkLoads(false);
        if(Build.VERSION.SDK_INT>=33)settings.setAlgorithmicDarkeningAllowed(false);
        else settings.setForceDark(WebSettings.FORCE_DARK_OFF);
        settings.setTextZoom(easy?115:100);
        settings.setSupportZoom(true);
        w.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        settings.setDomStorageEnabled(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        w.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onJsAlert(WebView view,String url,String message,JsResult result){
                if(view!=portal||!safe(url)||!"new".equals(service)||!"te".equals(language)||message==null||
                   !message.startsWith("If you have only one name"))return false;
                String help="ఒక్క పేరే ఉంటే ఇంటి పేరు దగ్గర మాత్రమే రాయండి. మొదటి పేరు దగ్గర అదే పేరు మళ్లీ రాయకండి.";
                new android.app.AlertDialog.Builder(MainActivity.this).setTitle(Uri.parse(url).getHost())
                    .setMessage(help+"\n\n"+message).setPositiveButton("సరే",(dialog,which)->result.confirm())
                    .setOnCancelListener(dialog->result.cancel()).show();
                speak("te",help);return true;
            }
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(view!=portal||!safe(view.getUrl())||fileResult!=null||params.getMode()!=FileChooserParams.MODE_OPEN)return false;
                Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"image/jpeg","image/png","application/pdf"});
                pickerPage=page;fileResult=cb;
                try{startActivityForResult(pick,74);}
                catch(ActivityNotFoundException e){fileResult=null;cb.onReceiveValue(null);}
                return true;
            }
        });
        w.setWebViewClient(new WebViewClient(){
            private boolean retried;
            private void fail(WebView view,String detail){
                page++;
                loading=false;
                loadFailed=true;
                event("error",detail);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
                if(v!=portal)return true;
                if(!r.isForMainFrame())return false;
                if(safe(r.getUrl().toString()))return false;
                event("error","Redirect");return true;
            }
            @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){
                if(v!=portal)return;
                page++;cancel();loading=true;loadFailed=false;
                if(!safe(url)){ v.stopLoading();event("error","Redirect");return; }
                event("loading",Uri.parse(url).getHost());
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e){
                if(v!=portal || !r.isForMainFrame() || !safe(r.getUrl().toString()))return;
                int code=e.getErrorCode();
                boolean transientFailure=code==ERROR_HOST_LOOKUP || code==ERROR_TIMEOUT || code==ERROR_CONNECT;
                if(!retried && !remembered && transientFailure && "GET".equals(r.getMethod()) && entry.equals(r.getUrl().toString())){
                    retried=true;
                    loadFailed=true;
                    int failedPage=++page;
                    ui.postDelayed(()->{
                        if(v==portal && page==failedPage && !isDestroyed())v.loadUrl(entry);
                    },1800);
                    return;
                }
                fail(v,"WebView "+code);
            }
            @Override public void onReceivedHttpError(WebView v,WebResourceRequest r,WebResourceResponse response){
                if(v==portal && r.isForMainFrame() && safe(r.getUrl().toString()))
                    fail(v,"HTTP "+response.getStatusCode());
            }
            @Override public void onPageCommitVisible(WebView v,String url){
                if(v==portal)fitPortal();
                if(!"new".equals(service)||v!=portal||!loading||!safe(url))return;
                int current=page;
                v.evaluateJavascript("!!document.querySelector('form#registerForm select#type')",ready->{
                    if("true".equals(ready)&&current==page&&loading)onPageFinished(v,url);
                });
            }
            @Override public void onPageFinished(WebView v,String url){
                // UIDAI can replace the initial path with "/" before WebView reports finish.
                if(loading&&v==portal&&safe(v.getUrl())&&safe(url)&&!loadFailed && Uri.parse(v.getUrl()).getHost().equals(Uri.parse(url).getHost()))url=v.getUrl();
                if(!loading)return;
                if(v!=portal || loadFailed || !safe(url) || !url.equals(v.getUrl()))return;
                fitPortal();
                loading=false;
                if(!remembered){
                    remembered=true;
                    account.remember(service,state,language);
                }
                int current=page;
                ui.postDelayed(()->{if(portal==v&&current==page)inspect("inspect","","");},260);
            }
            @Override public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail detail){
                if(view==portal){root.removeView(view);portal=null;view.destroy();event("error","WebView renderer");}
                return true;
            }
        });
        root.addView(w,new FrameLayout.LayoutParams(1,1));
        event("position","");
        String destination=entry;
        CookieManager.getInstance().removeAllCookies(done->{if(w==portal && !isDestroyed())w.loadUrl(destination);});
    }
    private void inspect(String action,String key,String value){
        WebView w=portal;
        if(w==null||loading||loadFailed||!safe(w.getUrl()))return;
        int current=page,request=++inspection;
        String url=w.getUrl();
        JSONArray args=new JSONArray().put(action).put(service).put(state).put(url).put(key).put(value);
        // Idle pages need no full DOM inspection or callback to the assistant.
        if("watch".equals(action)){
            if(!foreground||covered||busy||w.getVisibility()!=View.VISIBLE)return;
            int idleScanMs=lowMemoryDevice?16000:8000;
            w.evaluateJavascript("(()=>{const s=window.__janVoiceWatch;return !s||s.dirty||performance.now()-s.last>="+idleScanMs+"})()",dirty->{
                if("true".equals(dirty)&&w==portal&&current==page&&request==inspection&&url.equals(w.getUrl())&&foreground&&!covered)
                    evaluateForm(w,current,request,url,args,true);
            });
        }else evaluateForm(w,current,request,url,args,false);
    }
    private void evaluateForm(WebView w,int current,int request,String url,JSONArray args,boolean watching){
        w.evaluateJavascript(helper+".apply(null,"+args.toString()+")",answer->{
            if(w==portal&&current==page&&request==inspection&&url.equals(w.getUrl()))
                event(watching?"watch":"screen",answer==null?"null":answer);
        });
    }
    private File complaintCapture;
    private String photoDraft;
    private static final int COMPLAINT_PHOTO=81;

    private void pickComplaintPhoto(String source,String draft){
        if(photoDraft!=null || portal!=null)return;
        photoDraft=draft;
        try{
            Intent intent;
            if("camera".equals(source)){
                File folder=new File(getCacheDir(),"scans");
                folder.mkdirs();
                complaintCapture=File.createTempFile("complaint",".jpg",folder);
                Uri output=androidx.core.content.FileProvider.getUriForFile(this,getPackageName()+".scan",complaintCapture);
                intent=new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE)
                    .putExtra(android.provider.MediaStore.EXTRA_OUTPUT,output)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            }else{
                intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
            }
            startActivityForResult(intent,COMPLAINT_PHOTO);
        }catch(Exception e){
            if(complaintCapture!=null)complaintCapture.delete();
            complaintCapture=null;photoDraft=null;
            event("complaintPhoto",new JSONArray().put(draft).put("").toString());
        }
    }

    private void receiveComplaintPhoto(int result,Intent data){
        File capture=complaintCapture;String draft=photoDraft;
        complaintCapture=null;photoDraft=null;
        if(result!=RESULT_OK || draft==null){if(capture!=null)capture.delete();return;}
        files.execute(()->{
            String encoded="";
            android.graphics.Bitmap image=null;
            try{
                Uri uri=data==null?null:data.getData();
                if(capture==null && (uri==null || !"content".equals(uri.getScheme())))throw new IOException();
                android.graphics.ImageDecoder.Source source=capture!=null
                    ?android.graphics.ImageDecoder.createSource(capture)
                    :android.graphics.ImageDecoder.createSource(getContentResolver(),uri);
                image=android.graphics.ImageDecoder.decodeBitmap(source,(decoder,info,src)->{
                    int w=info.getSize().getWidth(),h=info.getSize().getHeight();
                    double scale=Math.min(1.0,1024.0/Math.max(w,h));
                    decoder.setTargetSize(Math.max(1,(int)(w*scale)),Math.max(1,(int)(h*scale)));
                    decoder.setAllocator(android.graphics.ImageDecoder.ALLOCATOR_SOFTWARE);
                });
                ByteArrayOutputStream bytes=new ByteArrayOutputStream();
                for(int quality=80;quality>=20;quality-=15){
                    bytes.reset();
                    if(image.compress(android.graphics.Bitmap.CompressFormat.JPEG,quality,bytes) && bytes.size()<=240000){
                        encoded=android.util.Base64.encodeToString(bytes.toByteArray(),android.util.Base64.NO_WRAP);break;
                    }
                }
            }catch(Exception ignored){}finally{if(image!=null)image.recycle();if(capture!=null)capture.delete();}
            String resultData=new JSONArray().put(draft).put(encoded).toString();
            ui.post(()->{if(!isDestroyed())event("complaintPhoto",resultData);});
        });
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code==COMPLAINT_PHOTO){receiveComplaintPhoto(result,data);return;}
        if(code==76){complaints.result(result,data);return;}
        if(personal.result(code,result,data))return;
        if(code==75){
            phoneHintPending=false;
            if(result==RESULT_OK&&data!=null){
                try{
                    String number=Identity.getSignInClient(this).getPhoneNumberFromIntent(data);
                    event("phoneHint",number==null?"":number);
                }
                catch(Exception error){event("phoneHint","");}
            }
            return;
        }
        if(code!=74||fileResult==null)return;
        ValueCallback<Uri[]> cb=fileResult;fileResult=null;
        Uri uri=data!=null?data.getData():null;
        boolean ok=result==RESULT_OK&&portal!=null&&safe(portal.getUrl())&&page==pickerPage&&uri!=null&&"content".equals(uri.getScheme());
        cb.onReceiveValue(ok?new Uri[]{uri}:null);
    }
    private void closePortal(){closePortal(true);}
    private void closePortal(boolean clearCookies){
        if(fileResult!=null){fileResult.onReceiveValue(null);fileResult=null;}
        cancel();page++;
        if(!firstCleanup&&entry==null&&portal==null)return;
        firstCleanup=false;entry=null;
        if(portal!=null){
            WebView old=portal;
            portal=null;
            root.removeView(old);
            old.stopLoading();
            if(clearCookies)old.clearCache(true);
            old.destroy();
        }
        // Also clear cookies when ending a session without starting a new portal.
        if(clearCookies)CookieManager.getInstance().removeAllCookies(null);
        WebStorage.getInstance().deleteAllData();
    }
    @Override protected void onResume(){
        super.onResume();foreground=true;resumePermission();event("resume","");
        if(pendingPrompt!=null)speak(pendingLocale,pendingPrompt);
    }
    @Override protected void onPause(){foreground=false;cancel();event("suspended","");super.onPause();}
    @Override public void onBackPressed(){event("back","");}
    @Override public void onTrimMemory(int level){
        super.onTrimMemory(level);
        if(level>=TRIM_MEMORY_UI_HIDDEN && !busy){
            ui.removeCallbacks(discardSpeech);
            discardSpeech.run();
        }
    }
    @Override protected void onDestroy(){
        ui.removeCallbacks(discardSpeech);
        deviceSpeech.destroy();
        closePortal();
        network.unregisterNetworkCallback(online);personal.cleanup();files.shutdown();
        if(voice!=null)narration.execute(()->voice.shutdown());
        narration.shutdown();
        if(shell!=null){shell.destroy();shell=null;}
        worker.execute(()->{if(model!=0)release(model);});
        worker.shutdown();
        stopLocationRequest();locator.shutdownNow();
        super.onDestroy();
    }
}
