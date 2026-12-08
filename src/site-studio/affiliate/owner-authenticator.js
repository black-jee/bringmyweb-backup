// No secrets are persisted or logged. Auth operations use the signed-in user's SDK session.
async function requireIdentity(auth,ownerId){
 const {data,error}=await auth.getUser();
 if(error||!ownerId||data?.user?.id!==ownerId)throw Error("owner_session_changed");
}
export async function beginOwnerAuthenticator(auth,ownerId){
 await requireIdentity(auth,ownerId);
 const {data,error}=await auth.mfa.listFactors();
 if(error||!Array.isArray(data?.totp))throw Error("factor_list_unavailable");
 const verified=data.totp.find(f=>f.status==="verified");
 if(verified)return {factorId:verified.id,qrCode:null,secret:null};
 await requireIdentity(auth,ownerId);
 const {data:factor,error:enrollError}=await auth.mfa.enroll({factorType:"totp"});
 if(enrollError||!factor?.id||!factor.totp?.secret)throw Error("enrollment_unavailable");
 await requireIdentity(auth,ownerId);
 const qrCode=typeof factor.totp.qr_code==="string"&&factor.totp.qr_code.startsWith("data:image/svg+xml")?factor.totp.qr_code:null;
 return {factorId:factor.id,qrCode,secret:factor.totp.secret};
}
export async function verifyOwnerAuthenticator(auth,ownerId,factorId,code){
 if(!factorId||!/^\d{6}$/.test(code))throw Error("invalid_code");
 await requireIdentity(auth,ownerId);
 const result=await auth.mfa.challengeAndVerify({factorId,code});
 if(result.error)throw Error("verification_failed");
 await requireIdentity(auth,ownerId);
 const {data,error}=await auth.mfa.getAuthenticatorAssuranceLevel();
 if(error||data?.currentLevel!=="aal2")throw Error("assurance_unavailable");
 return true;
}
