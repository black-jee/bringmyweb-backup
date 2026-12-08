import React from "react";
import {BIO_STYLES,BIO_PALETTES,BIO_HEADERS,BIO_PRODUCTS,BIO_FONTS,BIO_BUTTONS,resolveBioDesign,applyBioDesign,applyBioStyle} from "./design-presets.js";
import BioStudioTemplate from "./Template.jsx";
export default function BioDesignPicker({document,assetUrls,disabled,onChange}){
 const design=resolveBioDesign(document);
 return <section className="bio-design-picker"><h2>Website style</h2><p>Choose a complete style, or customize the details. Your products and content stay the same.</p>
 <div className="bio-style-options">{Object.entries(BIO_STYLES).map(([id,p])=><button key={id} type="button" disabled={disabled} onClick={()=>onChange(d=>applyBioStyle(d,id))}><span className="bio-style-swatch" style={{background:BIO_PALETTES[p.palette].canvas,color:BIO_PALETTES[p.palette].ink,borderColor:BIO_PALETTES[p.palette].border}}><i style={{background:BIO_PALETTES[p.palette].accent}}/>{p.label}</span></button>)}</div>
 <label>Colour palette<select disabled={disabled} value={design.palette} onChange={e=>{const palette=e.target.value;onChange(d=>applyBioDesign(d,{palette}));}}>{Object.entries(BIO_PALETTES).map(([id,p])=><option key={id} value={id}>{p.label}</option>)}</select></label>
 <div className="bio-palette-swatches" aria-label="Selected palette">{["canvas","surface","accent","ink","soft"].map(key=><span key={key} style={{background:BIO_PALETTES[design.palette][key]}}/>)}</div>
 {[["header","Header layout",BIO_HEADERS],["products","Product layout",BIO_PRODUCTS],["font","Typography",BIO_FONTS],["button","Button style",BIO_BUTTONS]].map(([key,label,options])=><label key={key}>{label}<select disabled={disabled} value={design[key]} onChange={e=>{const value=e.target.value;onChange(d=>applyBioDesign(d,{[key]:value}));}}>{options.map(option=><option key={option} value={option}>{option}</option>)}</select></label>)}
 <details><summary>Preview your design</summary><div className="bio-design-preview" inert=""><BioStudioTemplate document={document} assetUrls={assetUrls} preview/></div></details>
 </section>;
}
