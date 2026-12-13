package org.janvoice.assist;

import android.app.Activity;
import android.content.Intent;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.Scope;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import java.net.URL;
import java.net.HttpURLConnection;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.function.BiConsumer;
import org.json.JSONObject;

final class ComplaintClient {
    private static final String ENDPOINT = "https://janvoice-complaints.janvoice-complaints.workers.dev/api/v1/complaints";
    private final Activity owner;
    private final ExecutorService io;
    private final BiConsumer<String,String> emit;
    private String pending, accountId;

    ComplaintClient(Activity owner, ExecutorService io, BiConsumer<String,String> emit) {
        this.owner=owner; this.io=io; this.emit=emit;
    }

    void request(boolean submit, String data) {
        FirebaseUser user=FirebaseAuth.getInstance().getCurrentUser();
        if(user==null || user.getEmail()==null){emit.accept("registryError","auth");return;}
        if(!submit){exchange(user,null,null,data);return;}
        if(pending!=null)return;
        pending=data; accountId=user.getUid();
        AuthorizationRequest request=AuthorizationRequest.builder()
            .setAccount(new android.accounts.Account(user.getEmail(),"com.google"))
            .setRequestedScopes(java.util.Arrays.asList(
                new Scope("openid"),new Scope("email"),
                new Scope("https://www.googleapis.com/auth/gmail.send"))).build();
        Identity.getAuthorizationClient(owner).authorize(request)
            .addOnSuccessListener(result->{
                if(result.hasResolution()){
                    try{owner.startIntentSenderForResult(result.getPendingIntent().getIntentSender(),76,null,0,0,0);}
                    catch(Exception e){denied();}
                }else authorized(result);
            }).addOnFailureListener(e->denied());
    }
    void result(int code, Intent data) {
        if(code!=Activity.RESULT_OK || data==null){denied();return;}
        try{authorized(Identity.getAuthorizationClient(owner).getAuthorizationResultFromIntent(data));}
        catch(Exception e){denied();}
    }
    private void denied(){pending=null;emit.accept("registryError","permission");}
    private void authorized(AuthorizationResult result) {
        FirebaseUser user=FirebaseAuth.getInstance().getCurrentUser();
        String body=pending; pending=null;
        if(body==null || user==null || !user.getUid().equals(accountId) || result.getAccessToken()==null){denied();return;}
        exchange(user,body,result.getAccessToken(),"");
    }
    private void exchange(FirebaseUser user,String body,String gmail,String page) {
        user.getIdToken(false).addOnSuccessListener(token->io.execute(()->{
            HttpURLConnection conn=null;
            String type="registryError", value="network";
            try {
                String query=body==null && !page.isEmpty()?"?page="+android.net.Uri.encode(page):"";
                conn=(HttpURLConnection)new URL(ENDPOINT+query).openConnection();
                conn.setInstanceFollowRedirects(false);
                conn.setConnectTimeout(10000);conn.setReadTimeout(30000);
                conn.setRequestProperty("Authorization","Bearer "+token.getToken());
                if(body!=null){
                    conn.setRequestMethod("POST");conn.setDoOutput(true);
                    conn.setRequestProperty("X-Gmail-Authorization","Bearer "+gmail);
                    conn.setRequestProperty("Content-Type","application/json");
                    try(OutputStream out=conn.getOutputStream()){out.write(body.getBytes(StandardCharsets.UTF_8));}
                }
                int status=conn.getResponseCode();
                if(status>=200 && status<300){
                    try(BufferedReader reader=new BufferedReader(new InputStreamReader(conn.getInputStream(),StandardCharsets.UTF_8))){
                        StringBuilder response=new StringBuilder(); String line;
                        while((line=reader.readLine())!=null)response.append(line);
                        value=new JSONObject(response.toString()).toString();
                    }
                    type=body==null?"registryList":"registryReceipt";
                }else if(status==422)value="outside";
                else if(status==401)value="auth";
                else if(status==403)value="permission";
            }catch(Exception ignored){}finally{if(conn!=null)conn.disconnect();}
            final String event=type, payload=value;
            owner.runOnUiThread(()->{
                FirebaseUser current=FirebaseAuth.getInstance().getCurrentUser();
                if(!owner.isDestroyed() && current!=null && current.getUid().equals(user.getUid()))emit.accept(event,payload);
            });
        })).addOnFailureListener(e->emit.accept("registryError","auth"));
    }
}
