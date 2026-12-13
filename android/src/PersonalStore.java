package org.janvoice.assist;

import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.graphics.*;
import android.provider.MediaStore;
import android.security.keystore.*;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.*;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import java.io.*;
import java.security.KeyStore;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.function.BiConsumer;
import org.json.*;

final class PersonalStore {
    private final Activity host;
    private final Account account;
    private final ExecutorService io;
    private final BiConsumer<String,String> send;
    private File photo;
    private String recipient;
    private static final int GALLERY=84,CAMERA=85,ATTACH=86;
    PersonalStore(Activity h,Account a,ExecutorService queue,BiConsumer<String,String> sink){
        host=h;account=a;io=queue;send=sink;
    }
    private void emit(String owner,String event,String data){
        host.runOnUiThread(()->{
            if(!host.isDestroyed()&&owner.equals(account.ownerId()))send.accept(event,data);
        });
    }
    private SecretKey key(String id)throws Exception{
        String alias="org.janvoice.v1."+id;
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);
        if(ks.containsAlias(alias))return (SecretKey)ks.getKey(alias,null);
        KeyGenerator generator=KeyGenerator.getInstance("AES","AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return generator.generateKey();
    }
    private JSONObject read(String id)throws Exception{
        String saved=host.getSharedPreferences(id,0).getString("personal",null);
        if(saved==null)return new JSONObject();
        byte[] raw=Base64.decode(saved,Base64.NO_WRAP);
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE,key(id),new GCMParameterSpec(128,raw,0,12));
        return new JSONObject(new String(c.doFinal(raw,12,raw.length-12),StandardCharsets.UTF_8));
    }
    private void save(String id,JSONObject data)throws Exception{
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key(id));
        ByteArrayOutputStream bytes=new ByteArrayOutputStream();
        bytes.write(c.getIV());bytes.write(c.doFinal(data.toString().getBytes(StandardCharsets.UTF_8)));
        if(!host.getSharedPreferences(id,0).edit().putString("personal",Base64.encodeToString(bytes.toByteArray(),Base64.NO_WRAP)).commit())throw new IOException();
    }
    void handle(String op,String value){
        String id=account.ownerId();
        if(op.equals("photo")||op.equals("scan")||op.equals("attach")){
            recipient=id;
            try{
                if(op.equals("photo")){
                    File folder=new File(host.getCacheDir(),"scans");folder.mkdirs();
                    photo=File.createTempFile("page",".jpg",folder);
                    Uri output=FileProvider.getUriForFile(host,"org.janvoice.assist.scan",photo);
                    host.startActivityForResult(new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT,output)
                        .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION|Intent.FLAG_GRANT_READ_URI_PERMISSION),CAMERA);
                }else{
                    boolean attach=op.equals("attach");
                    Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(attach?"*/*":"image/*");
                    if(attach)pick.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"application/pdf","image/jpeg","image/png"});
                    host.startActivityForResult(pick,attach?ATTACH:GALLERY);
                }
            }catch(Exception ex){cleanup();emit(id,"personalError","");}
            return;
        }
        io.execute(()->{
            try{
                JSONObject saved=read(id);
                if(op.equals("save")){
                    JSONObject data=new JSONObject(value);
                    if(value.length()>32000)throw new IOException();
                    save(id,data);saved=data;
                }
                if(op.equals("view")){
                    JSONArray rows=saved.optJSONArray("receipts");
                    if(rows==null)return;
                    for(int i=0;i<rows.length();i++){
                        JSONObject row=rows.getJSONObject(i);
                        if(!value.equals(row.optString("ref")))continue;
                        Uri u=Uri.parse(row.getString("uri"));
                        if(!"content".equals(u.getScheme()))throw new IOException();
                        String mime=host.getContentResolver().getType(u);
                        host.runOnUiThread(()->{
                            if(!id.equals(account.ownerId()))return;
                            try{host.startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(u,mime).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));}
                            catch(Exception e){emit(id,"personalError","");}
                        });return;
                    }
                }
                emit(id,op.equals("save")?"saved":"personal",saved.toString());
            }catch(Exception e){emit(id,"personalError","");}
        });
    }
    void cleanup(){if(photo!=null){photo.delete();photo=null;}}
    boolean result(int code,int status,Intent data){
        if(code<GALLERY||code>ATTACH)return false;
        String id=recipient;
        if(id==null||!id.equals(account.ownerId())||status!=Activity.RESULT_OK){cleanup();send.accept("scanCancel","");return true;}
        Uri uri=code==CAMERA&&photo!=null?Uri.fromFile(photo):data==null?null:data.getData();
        if(uri==null || (code!=CAMERA&&!"content".equals(uri.getScheme()))){cleanup();emit(id,"personalError","");return true;}
        if(code==ATTACH){
            try{
                host.getContentResolver().takePersistableUriPermission(uri,Intent.FLAG_GRANT_READ_URI_PERMISSION);
                emit(id,"attached",uri.toString());
            }catch(Exception e){emit(id,"personalError","");}
            return true;
        }
        io.execute(()->{
            try{
                ImageDecoder.Source src=ImageDecoder.createSource(host.getContentResolver(),uri);
                Bitmap bitmap=ImageDecoder.decodeBitmap(src,(decoder,info,source)->{
                    decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                    int max=Math.max(info.getSize().getWidth(),info.getSize().getHeight());
                    decoder.setTargetSampleSize(Math.max(1,(max+2047)/2048));
                });
                TextRecognizer scanner=TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
                scanner.process(InputImage.fromBitmap(bitmap,0)).addOnSuccessListener(t->emit(id,"ocr",t.getText()))
                    .addOnFailureListener(e->emit(id,"personalError","")).addOnCompleteListener(task->{scanner.close();bitmap.recycle();});
            }catch(Exception|OutOfMemoryError e){emit(id,"personalError","");}
            finally{cleanup();}
        });
        return true;
    }
}
