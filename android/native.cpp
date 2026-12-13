#include <jni.h>
#include <android/asset_manager_jni.h>
#include "whisper.h"
#include <algorithm>
#include <string>
#include <vector>
#include <thread>

extern "C" JNIEXPORT jlong JNICALL
Java_org_janvoice_assist_MainActivity_boot(JNIEnv *env, jclass, jobject assets) {
    auto file=AAssetManager_open(AAssetManager_fromJava(env,assets),"whisper.bin",AASSET_MODE_BUFFER);
    if (!file) return 0;
    auto cfg=whisper_context_default_params();
    cfg.use_gpu=false;
    auto buf=const_cast<void*>(AAsset_getBuffer(file));
    whisper_context *ctx=nullptr;
    try {
        if (buf) ctx=whisper_init_from_buffer_with_params(buf,AAsset_getLength(file),cfg);
    } catch (...) {}
    AAsset_close(file);
    return reinterpret_cast<jlong>(ctx);
}

extern "C" JNIEXPORT jbyteArray JNICALL
Java_org_janvoice_assist_MainActivity_decode(JNIEnv *env,jclass,jlong handle,jshortArray audio,jstring locale) {
    auto ctx=reinterpret_cast<whisper_context*>(handle);
    if (!ctx) return nullptr;
    const char *s=env->GetStringUTFChars(locale,nullptr);
    std::string lang(s);
    env->ReleaseStringUTFChars(locale,s);
    try {
        int n=env->GetArrayLength(audio);
        std::vector<short> pcm(n);
        env->GetShortArrayRegion(audio,0,n,pcm.data());
        const int lead=lang.rfind("te:",0)==0?3200:0;
        std::vector<float> samples(std::max(17600,n+lead),0.f);
        for(int i=0;i<n;i++) samples[i+lead]=pcm[i]/32768.f;
        auto p=whisper_full_default_params(WHISPER_SAMPLING_GREEDY);
        p.n_threads=std::clamp((int)std::thread::hardware_concurrency()-1,1,4);
        auto sep=lang.find(':');
        auto task=sep==std::string::npos?std::string():lang.substr(sep+1);
        if(sep!=std::string::npos)lang.resize(sep);
        p.language=lang.c_str();
        if(lang=="te"){
            p.initial_prompt="నమస్కారం. తెలుగు భాషలో మాట్లాడుతున్నాను.";
            p.max_tokens=std::min(180,32+n/800);
            if(n<=16000*6) p.audio_ctx=768;
            if(task=="number"){
                p.initial_prompt="Ankelu cheppandi. Digits, date of birth, phone number.";
                p.audio_ctx=n<=16000*6?1024:0;
                p.max_tokens=80;
            }
            if(task=="problem"&&n>=16000*2){
                p.initial_prompt="Telugulo maatlaadandi. Meeku emi sahaayam kaavaali?";
                p.audio_ctx=1024;
            }
        }
        p.translate=false;
        p.no_context=p.no_timestamps=p.single_segment=p.suppress_blank=true;
        p.print_progress=p.print_realtime=p.print_timestamps=p.print_special=false;
        p.temperature_inc=0;
        p.greedy.best_of=1;
        if(whisper_full(ctx,p,samples.data(),samples.size())!=0) return nullptr;
        std::string txt;
        for(int i=0;i<whisper_full_n_segments(ctx);i++) {
            if (whisper_full_get_segment_no_speech_prob(ctx,i)<0.65f)
                txt+=whisper_full_get_segment_text(ctx,i);
        }
        auto out=env->NewByteArray(txt.size());
        env->SetByteArrayRegion(out,0,txt.size(),reinterpret_cast<const jbyte*>(txt.data()));
        return out;
    } catch (...) { return nullptr; }
}

extern "C" JNIEXPORT void JNICALL
Java_org_janvoice_assist_MainActivity_release(JNIEnv*,jclass,jlong handle) {
    if (handle) whisper_free(reinterpret_cast<whisper_context*>(handle));
}
