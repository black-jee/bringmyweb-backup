import React, { useState } from "react";
import "./business-home.css";

function BusinessExample({ shop }) {
  const [opened, setOpened] = useState(false);
  return <article className={shop ? "bh-example bh-shop" : "bh-example bh-course"}>
    <small>Fictional {shop ? "BioStudio shop" : "SkillBridge course"} example</small>
    <h2>{shop ? "Clay & Kiln" : "Orbit Maths"}</h2>
    <p>{shop ? "Handmade ceramics · Jaipur" : "Small-group tuition · Pune"}</p>
    <div className="bh-listing">
      <strong>{shop ? "Speckled chai cup" : "Class 10 algebra"}</strong>
      <span>{shop ? "₹350 · Stoneware" : "Weekend batch · 6 weeks"}</span>
    </div>
    <button type="button" aria-expanded={opened} onClick={() => setOpened(!opened)}>
      {opened ? "Close example" : shop ? "Preview WhatsApp enquiry" : "Preview course enquiry"}
    </button>
    {opened && <div className="bh-result" role="status">{shop ?
      <>The buyer’s WhatsApp draft reads “Hi, is the speckled chai cup available?” The buyer chooses whether to send it.</> :
      <>A visitor asks “Are weekend seats available?” The tutor sees the question under this website’s enquiries in My Sites.</>}
    </div>}
  </article>;
}

export default function BusinessHome() {
  return <main className="bh">
    <nav aria-label="Main navigation"><a className="bh-brand" href="/">Bring My Web</a><a href="/login">Sign in</a></nav>
    <header>
      <h1>One link for your products or courses.</h1>
      <p>Give customers a page they can browse from your Instagram bio or WhatsApp profile. Take product questions on WhatsApp or collect course enquiries in My Sites.</p>
      <div className="bh-actions"><a className="bh-primary" href="#examples">See an example</a><a href="/signup">Create your website →</a></div>
    </header>
    <section id="examples" aria-label="Explore the two website examples"><BusinessExample shop/><BusinessExample shop={false}/></section>
    <section className="bh-details"><h2>From your first draft to a shareable link</h2>
      <ol><li>Choose your website and add your products or courses.</li><li>Preview your page and review publishing options in My Sites.</li><li>Publish and share the website address with customers.</li></ol>
      <details><summary>What does publishing include?</summary><p>Publishing covers hosting and a Bring My Web address for the active period. You can edit and republish the same website during that period.</p></details>
      <details><summary>Can I see the price before paying?</summary><p>Yes. Your workspace shows the available publishing periods and the price before you start checkout.</p></details>
      <details><summary>Do I receive a personal domain?</summary><p>The included address uses Bring My Web. A personal .in or .com registration is separate.</p></details>
      <a className="bh-primary" href="/signup">Create your website</a>
    </section>
  </main>;
}
