import React, { useState } from "react";

export default function SitePublicReviews({ onSubmitReview, reviews = [] }) {
  const [name,setName]=useState("");
  const [email,setEmail]=useState("");
  const [rating,setRating]=useState("5");
  const [review,setReview]=useState("");
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  const submit=async(event)=>{
    event.preventDefault();
    if(busy||typeof onSubmitReview!=="function")return;
    setBusy(true);setError("");setNotice("");
    try{
      await onSubmitReview({author_name:name.trim(),author_email:email.trim(),rating:Number(rating),review_text:review.trim()});
      setName("");setEmail("");setRating("5");setReview("");
      setNotice("Thank you. Your review has been sent for approval and will appear here once approved.");
    }catch{setError("We couldn't submit your review right now. Please try again.");}
    finally{setBusy(false);}
  };
  return <section className="dimw-section dimw-public-reviews" aria-labelledby="dimw-public-reviews-title">
    <div className="dimw-section-heading"><span className="dimw-eyebrow">CUSTOMER VOICES</span><h2 id="dimw-public-reviews-title">Reviews</h2><p>Read approved reviews or share your experience.</p></div>
    {reviews.length?<div className="dimw-public-review-grid">{reviews.map((item,index)=><article key={item.id||index} className="dimw-public-review"><div aria-label={item.rating+" out of 5 stars"}>{"★".repeat(Number(item.rating)||0)}{"☆".repeat(5-(Number(item.rating)||0))}</div><blockquote>{item.review_text}</blockquote><strong>{item.author_name}</strong></article>)}</div>:<p className="dimw-form-note">No approved reviews yet. You can be the first to share your experience.</p>}
    <form className="dimw-public-review-form" onSubmit={submit}>
      <h3>Write a review</h3>
      <label>Your name<input value={name} onChange={e=>setName(e.target.value)} maxLength={80} required disabled={busy}/></label>
      <label>Email (kept private)<input type="email" value={email} onChange={e=>setEmail(e.target.value)} maxLength={254} required disabled={busy}/></label>
      <label>Rating<select value={rating} onChange={e=>setRating(e.target.value)} disabled={busy}><option value="5">★★★★★ — Excellent</option><option value="4">★★★★☆ — Very good</option><option value="3">★★★☆☆ — Good</option><option value="2">★★☆☆☆ — Fair</option><option value="1">★☆☆☆☆ — Poor</option></select></label>
      <label>Your review<textarea value={review} onChange={e=>setReview(e.target.value)} minLength={5} maxLength={2000} rows={4} required disabled={busy} placeholder="Share your experience…"/></label>
      <button className="dimw-button" type="submit" disabled={busy||name.trim().length<1||email.trim().length<5||review.trim().length<5}>{busy?"Submitting…":"Submit review"}</button>
      <p className="dimw-form-note">Your review stays private until approved. Your email is never displayed publicly.</p>
      {notice?<p className="dimw-form-success" role="status">{notice}</p>:null}
      {error?<p className="dimw-form-error" role="alert">{error}</p>:null}
    </form>
  </section>;
}
