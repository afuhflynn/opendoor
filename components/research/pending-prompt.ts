/**
 * SessionStorage handoff for the first prompt of a newly created thread.
 *
 * Creating a thread happens on `/research`; navigation to
 * `/research/[threadId]` remounts the workspace, so the starter prompt is
 * staged here and consumed exactly once by the new chat.
 */

const KEY_PREFIX = "opendoor:research:pending-prompt:";

function keyFor(threadId: string): string {
  return `${KEY_PREFIX}${threadId}`;
}

export function storePendingPrompt(threadId: string, prompt: string): void {
  try {
    sessionStorage.setItem(keyFor(threadId), prompt);
  } catch {
    // Storage may be unavailable (private mode); navigation still works and
    // the user can retype the prompt.
  }
}

export function takePendingPrompt(threadId: string): string | null {
  try {
    const key = keyFor(threadId);
    const value = sessionStorage.getItem(key);
    if (value) sessionStorage.removeItem(key);
    return value?.trim() ? value : null;
  } catch {
    return null;
  }
}
