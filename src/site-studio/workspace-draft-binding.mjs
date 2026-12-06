// Callbacks retain the binding from their render, not whichever lease is
// currently stored in the mutable ref when a delayed callback finally runs.
export function assertWorkspaceDraftBinding(binding, current, draft, owner) {
  if (!binding || binding !== current || !draft || !owner ||
      binding.owner !== owner || binding.projectId !== draft.projectId ||
      binding.draftId !== draft.draftId || !binding.lease?.isCurrent()) {
    throw new Error('Website selection has changed. Reopen the website.');
  }
  return binding;
}

// A save receipt may advance the revision, but must never replace the
// workspace's project, package, or draft identity with caller-provided fields.
export function publicationDraft(activeDraft, savedDraft) {
  if (!activeDraft?.draftId || !savedDraft || savedDraft.draftId !== activeDraft.draftId ||
      !Number.isSafeInteger(activeDraft.revision) || !Number.isSafeInteger(savedDraft.revision) ||
      savedDraft.revision < activeDraft.revision || savedDraft.revision > activeDraft.revision + 1 ||
      !savedDraft.document || typeof savedDraft.document !== 'object' || Array.isArray(savedDraft.document) ||
      savedDraft.ok === false || (savedDraft.projectId !== undefined && savedDraft.projectId !== activeDraft.projectId) ||
      (savedDraft.packageId !== undefined && savedDraft.packageId !== activeDraft.packageId)) {
    throw new Error('The saved draft does not match the selected website. Reopen the website.');
  }
  return { ...activeDraft, revision: savedDraft.revision, document: savedDraft.document };
}
