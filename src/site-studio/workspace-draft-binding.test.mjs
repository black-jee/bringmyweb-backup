import test from 'node:test';
import assert from 'node:assert/strict';
import {assertWorkspaceDraftBinding,publicationDraft} from './workspace-draft-binding.mjs';
import {createR2ImageScope} from './r2-image-scope.mjs';
const owner='owner-a',draft={projectId:'project-a',draftId:'draft-a',packageId:'template-a',revision:5,document:{title:'Before'}};
function fixture(){const scope=createR2ImageScope();const binding={owner,projectId:draft.projectId,draftId:draft.draftId,lease:scope.begin()};return {scope,binding};}
test('matching current rendered draft and owner can act',()=>{const {binding}=fixture();assert.equal(assertWorkspaceDraftBinding(binding,binding,draft,owner),binding);});
test('stale callback cannot borrow a new project lease',()=>{const {binding,scope}=fixture();const current={owner,projectId:'project-b',draftId:'draft-b',lease:scope.begin()};assert.throws(()=>assertWorkspaceDraftBinding(binding,current,draft,owner),/selection has changed/);});
test('same project reopened invalidates former editor callbacks',()=>{const {binding,scope}=fixture();const current={...binding,lease:scope.begin()};assert.throws(()=>assertWorkspaceDraftBinding(binding,current,draft,owner));});
test('sign out, owner mismatch and draft mismatch deny operations',()=>{const {binding,scope}=fixture();assert.throws(()=>assertWorkspaceDraftBinding(binding,binding,draft,'other'));assert.throws(()=>assertWorkspaceDraftBinding(binding,binding,{...draft,draftId:'other'},owner));scope.close();assert.throws(()=>assertWorkspaceDraftBinding(binding,binding,draft,owner));});
test('publication consumes exact successful next revision without copying extra identity',()=>{const result=publicationDraft(draft,{ok:true,draftId:draft.draftId,revision:6,document:{title:'After'},siteStatus:'fake'});assert.deepEqual(result,{...draft,revision:6,document:{title:'After'}});});
test('same saved revision works for professional editor and privacy screen',()=>{assert.deepEqual(publicationDraft(draft,draft),draft);});
test('publication refuses wrong draft/project/package or stale future or malformed receipt',()=>{for(const patch of [{draftId:'other'},{projectId:'other'},{packageId:'other'},{revision:4},{revision:7},{revision:NaN},{document:null},{document:[]},{ok:false}])assert.throws(()=>publicationDraft(draft,{...draft,...patch}));assert.throws(()=>publicationDraft(draft,null));});
