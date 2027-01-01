/** Delegation is deliberately separate from the global platform-operator role. */
export function eligibleDelegatedDeveloper(profile, emulator = false) {
  const username = String(profile?.githubUsername || "").toLowerCase();
  return profile?.status === "active" && profile.githubConnected === true && typeof profile.githubUsername === "string" &&
    /^[a-z0-9-]{1,39}$/.test(username) &&
    profile.branchName === "dev-orbita-" + username &&
    profile.accessSettings?.branchOnly === true && profile.accessSettings?.repositoryWrite !== true &&
    ((profile.githubConnectionMode === "oauth" && profile.githubAccessStatus === "granted") ||
      (emulator && profile.githubConnectionMode === "emulator" && profile.githubAccessStatus === "simulated"));
}
export function activeDelegation(delegation, developer, emulator = false) {
  return delegation?.status === "approved" && eligibleDelegatedDeveloper(developer, emulator) &&
    delegation.githubUsername === developer.githubUsername.toLowerCase() &&
    delegation.branchName === developer.branchName;
}
