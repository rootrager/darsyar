import { composeVibePrompt, type LearnerVibeProfile } from "../core/vibe.ts";
import { vibeStore } from "../store/vibe.ts";

export function readVibeProfile(): LearnerVibeProfile | null {
	return vibeStore.read();
}

export function saveVibeProfile(profile: LearnerVibeProfile): LearnerVibeProfile {
	return vibeStore.save(profile);
}

export function clearVibeProfile(): void {
	vibeStore.clear();
}

export function activeVibeAppendix(): string {
	return composeVibePrompt(vibeStore.read());
}
