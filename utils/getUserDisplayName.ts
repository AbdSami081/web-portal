
export interface UserDisplayNameSource {
  userCode?: string;
  userName?: string;
  fullName?: string;
}

const STATIC_USER_NAMES: Record<string, string> = {
  SL01: "Development",
  Dev01: "Development",
};

export const getUserDisplayName = (user?: UserDisplayNameSource | null): string => {
  if (!user) return "User";

  const userCode = user.userCode?.trim();
  const apiNames = [user.fullName?.trim(), user.userName?.trim()].filter(
    (name): name is string => Boolean(name)
  );
  const realApiName = apiNames.find((name) => name !== userCode);

  if (realApiName) return realApiName;

  return (userCode && STATIC_USER_NAMES[userCode]) || apiNames[0] || userCode || "User";
};
