export function buildBioEnquiry(values={}){
  const sender_name=String(values.name||"").trim(),sender_email=String(values.email||"").trim(),sender_phone=String(values.phone||"").trim(),message=String(values.message||"").trim();
  if(!sender_name||sender_name.length>100||!message||message.length>4000)throw new Error("Name and message are required.");
  if(!sender_email&&!sender_phone)throw new Error("Provide a contact method.");
  if(sender_email&&(sender_email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sender_email)))throw new Error("Invalid email.");
  if(sender_phone&&(sender_phone.length<7||sender_phone.length>30))throw new Error("Invalid phone.");
  return {sender_name,sender_email,sender_phone,message};
}
