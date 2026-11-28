import React from "react";

/** Shared, plain-language first steps for every beginner Simple Editor. */
export default function SimpleEditorGettingStarted({ imported = false }) {
  const steps = imported
    ? [
        ["Choose", "Choose an item from the list below."],
        ["Change", "Edit its text, link, image or supported style."],
        ["Check", "See the result in your live preview."]
      ]
    : [
        ["Select", "Tap any text, photo or button in the preview."],
        ["Edit", "Change the selected item in the editing panel."],
        ["Check", "Your live preview updates as you work."]
      ];

  return <section className="ss-simple-getting-started" aria-label="How to edit your website">
    <div className="ss-simple-getting-started__heading">
      <span className="ss-simple-getting-started__spark" aria-hidden="true">✦</span>
      <div>
        <strong>Editing is simple — start here</strong>
        <p>{imported ? "Your imported website is ready for careful, item-by-item edits." : "No website-building experience needed. Just follow these three steps."}</p>
      </div>
    </div>
    <ol className="ss-simple-getting-started__steps">
      {steps.map(([title, description], index) => <li key={title}>
        <span className="ss-simple-getting-started__number" aria-hidden="true">{index + 1}</span>
        <span className="ss-simple-getting-started__step-copy">
          <strong>{title}</strong>
          <span>{description}</span>
        </span>
      </li>)}
    </ol>
    <p className="ss-simple-getting-started__tip">Tip: You can use Undo if you want to reverse your last change.</p>
  </section>;
}
