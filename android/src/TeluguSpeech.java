package org.janvoice.assist;

import android.app.Activity;
import android.content.Intent;
import android.os.*;
import android.speech.*;
import java.util.*;
import java.util.function.Consumer;

// Use only an installed, local te-IN voice model. Never invoke a cloud recognizer.
final class TeluguSpeech implements RecognitionListener {
    private final Handler main=new Handler(Looper.getMainLooper());
    private SpeechRecognizer engine;
    private boolean available;
    private Consumer<String> done;
    private final Runnable timeout=()->finish("",true);
    private static Intent request(){
        return new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE,"te-IN")
            .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE,true)
            .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS,4);
    }
    @android.annotation.TargetApi(33)
    void init(Activity host){
        if(Build.VERSION.SDK_INT<33)return;
        try{
            if(!SpeechRecognizer.isOnDeviceRecognitionAvailable(host))return;
            engine=SpeechRecognizer.createOnDeviceSpeechRecognizer(host);
            engine.setRecognitionListener(this);
            engine.checkRecognitionSupport(request(),host.getMainExecutor(),new RecognitionSupportCallback(){
                public void onSupportResult(RecognitionSupport result){
                    for(String tag:result.getInstalledOnDeviceLanguages())
                        if("te-IN".equalsIgnoreCase(tag)||"te".equalsIgnoreCase(tag))available=true;
                }
                public void onError(int error){available=false;}
            });
        }catch(RuntimeException ignored){available=false;}
    }
    boolean start(Consumer<String> callback){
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
        if(options!=null)for(String value:options){
            if(value!=null&&value.matches(".*[\\u0c00-\\u0c7f0-9].*")){finish(value,false);return;}
        }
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
