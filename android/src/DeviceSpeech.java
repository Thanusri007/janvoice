package org.janvoice.assist;

import android.app.Activity;
import android.content.Intent;
import android.os.*;
import android.speech.*;
import java.util.*;
import java.util.function.Consumer;

// Use the selected installed offline language; Whisper remains the fallback.
final class DeviceSpeech implements RecognitionListener {
    private final Handler main=new Handler(Looper.getMainLooper());
    private SpeechRecognizer engine;
    private boolean available;
    private Activity host;
    private String language="";
    private int revision;
    private Consumer<String> done;
    private final Runnable timeout=()->finish("",true);
    private Intent request(){
        return new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE,language+"-IN")
            .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE,true)
            .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS,4);
    }
    void init(Activity activity){host=activity;}
    @android.annotation.TargetApi(33)
    void prepare(String selected){
        if(selected.equals(language))return;
        cancel();
        language=selected;available=false;
        final int query=++revision;
        if(Build.VERSION.SDK_INT<33)return;
        try{
            if(!SpeechRecognizer.isOnDeviceRecognitionAvailable(host))return;
            if(engine==null){
                engine=SpeechRecognizer.createOnDeviceSpeechRecognizer(host);
                engine.setRecognitionListener(this);
            }
            engine.checkRecognitionSupport(request(),host.getMainExecutor(),new RecognitionSupportCallback(){
                public void onSupportResult(RecognitionSupport result){
                    if(query!=revision)return;
                    for(String tag:result.getInstalledOnDeviceLanguages())
                        if(selected.equals(Locale.forLanguageTag(tag.replace('_','-')).getLanguage()))available=true;
                }
                public void onError(int error){if(query==revision)available=false;}
            });
        }catch(RuntimeException ignored){available=false;}
    }
    boolean start(String selected,Consumer<String> callback){
        if(!selected.equals(language)){prepare(selected);return false;}
        if(!available||engine==null)return false;
        try{
            done=callback;
            engine.startListening(request());
            main.postDelayed(timeout,25000);
            return true;
        }catch(RuntimeException ex){done=null;available=false;return false;}
    }
    void stop(){if(done!=null)try{engine.stopListening();}catch(RuntimeException ex){finish("",true);}}
    void cancel(){
        main.removeCallbacks(timeout);
        if(done!=null){
            done=null;
            try{engine.cancel();}catch(RuntimeException ignored){}
        }
    }
    void destroy(){
        revision++;
        cancel();
        if(engine!=null)try{engine.destroy();}catch(RuntimeException ignored){}
        engine=null;
    }
    private void finish(String result,boolean failed){
        Consumer<String> callback=done;
        if(callback==null)return;
        main.removeCallbacks(timeout);
        done=null;
        if(failed){available=false;try{engine.cancel();}catch(RuntimeException ignored){}}
        callback.accept(result);
    }
    public void onResults(Bundle bundle){
        if(bundle==null){finish("",true);return;}
        List<String> options=bundle.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        String first=options==null||options.isEmpty()?null:options.get(0);
        finish(first==null?"":first,false);
    }
    public void onError(int code){finish("",code!=SpeechRecognizer.ERROR_NO_MATCH&&code!=SpeechRecognizer.ERROR_SPEECH_TIMEOUT);}
    public void onReadyForSpeech(Bundle b){}
    public void onBeginningOfSpeech(){}
    public void onRmsChanged(float rms){}
    public void onBufferReceived(byte[] buf){}
    public void onEndOfSpeech(){}
    public void onPartialResults(Bundle b){}
    public void onEvent(int type,Bundle extras){}
}
