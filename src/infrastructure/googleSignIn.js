import { signInWithPopup } from "firebase/auth";

// The normal build always uses the official Google OAuth popup.
export function signInGoogle(auth, provider) {
  return signInWithPopup(auth, provider);
}
