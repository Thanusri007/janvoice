package org.janvoice.assist;

import android.app.Activity;
import android.content.SharedPreferences;
import androidx.credentials.*;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialException;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import com.google.firebase.auth.GoogleAuthProvider;
import org.json.*;
import java.util.function.BiConsumer;

/** Account switching is only available outside a portal session. */
final class Account {
    private final Activity owner;
    private final FirebaseAuth auth=FirebaseAuth.getInstance();
    private final CredentialManager manager;
    private final BiConsumer<String,String> emit;
    private boolean signing;

    Account(Activity activity,BiConsumer<String,String> callback){
        owner=activity;
        emit=callback;
        manager=CredentialManager.create(activity);
    }

    String ownerId(){
        FirebaseUser user=auth.getCurrentUser();
        return user==null?"guest":"local-"+user.getUid();
    }
    private SharedPreferences store(){
        FirebaseUser user=auth.getCurrentUser();
        return owner.getSharedPreferences(user==null?"guest":"local-"+user.getUid(),Activity.MODE_PRIVATE);
    }

    private JSONArray recent(){
        try{return new JSONArray(store().getString("recent","[]"));}
        catch(JSONException e){return new JSONArray();}
    }

    void publish(){
        FirebaseUser user=auth.getCurrentUser();
        String label=user==null?"":user.getDisplayName();
        if(label==null || (user!=null&&label.isEmpty()))label=user.getEmail();
        if(label==null)label="Google";
        emit.accept("account",new JSONArray().put(label).put(recent()).toString());
    }

    void remember(String id,String region,String lang){
        JSONArray records=recent(),next=new JSONArray();
        next.put(new JSONArray().put(id).put(region).put(lang).put(System.currentTimeMillis()));
        for(int i=0;i<records.length()&&next.length()<15;i++){
            JSONArray row=records.optJSONArray(i);
            if(row!=null && !(id.equals(row.optString(0))&&region.equals(row.optString(1))&&lang.equals(row.optString(2))))next.put(row);
        }
        store().edit().putString("recent",next.toString()).apply();
        publish();
    }

    void remove(String timestamp){
        JSONArray records=recent();
        for(int i=records.length()-1;i>=0;i--){
            JSONArray r=records.optJSONArray(i);
            if(r!=null && timestamp.equals(r.optString(3)))records.remove(i);
        }
        store().edit().putString("recent",records.toString()).apply();
        publish();
    }

    private void failure(){
        signing=false;emit.accept("authError","");
    }

    void toggle(){
        if(signing)return;
        signing=true;
        if(auth.getCurrentUser()!=null){
            auth.signOut();
            signing=false;publish();
            manager.clearCredentialStateAsync(new ClearCredentialStateRequest(),null,owner.getMainExecutor(),
                new CredentialManagerCallback<Void,ClearCredentialException>(){
                    public void onResult(Void result){}
                    public void onError(ClearCredentialException ex){}
                });
            return;
        }
        try{
            GetSignInWithGoogleOption option=new GetSignInWithGoogleOption.Builder(
                owner.getString(R.string.default_web_client_id)).build();
            GetCredentialRequest request=new GetCredentialRequest.Builder().addCredentialOption(option).build();
            manager.getCredentialAsync(owner,request,null,owner.getMainExecutor(),
                new CredentialManagerCallback<GetCredentialResponse,GetCredentialException>(){
                    public void onError(GetCredentialException ex){failure();}
                    public void onResult(GetCredentialResponse response){
                        try{
                            Credential credential=response.getCredential();
                            if(!GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())){
                                failure();return;
                            }
                            String token=GoogleIdTokenCredential.createFrom(credential.getData()).getIdToken();
                            auth.signInWithCredential(GoogleAuthProvider.getCredential(token,null))
                                .addOnCompleteListener(task->{
                                    if(!task.isSuccessful()){failure();return;}
                                    signing=false;publish();
                                });
                        }catch(Exception e){failure();}
                    }
                });
        }catch(RuntimeException e){failure();}
    }
}
