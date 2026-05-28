export type MemberConfig = {
  id: string;
  name: string;
  apiKey: string;
  note?: string;
  color: string;
};

const palette = ["#2563eb", "#059669", "#dc2626", "#7c3aed", "#ca8a04", "#0891b2", "#be123c", "#4f46e5"];

function parseMembersFromEnv(): MemberConfig[] {
  const raw = process.env.API_KEY_MEMBERS;

  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw) as Array<Partial<MemberConfig>>;
    return parsed
      .filter((member): member is Partial<MemberConfig> & { name: string; apiKey: string } => Boolean(member.name && member.apiKey))
      .map((member, index) => ({
        id: member.id ?? slugify(member.name),
        name: member.name,
        apiKey: member.apiKey,
        note: member.note,
        color: member.color ?? palette[index % palette.length],
      }));
  } catch {
    return [];
  }
}

export function getMembers(): MemberConfig[] {
  const configuredMembers = parseMembersFromEnv();

  if (configuredMembers.length > 0) {
    return configuredMembers;
  }

  return [
    {
      id: "member-1",
      name: "Member One",
      apiKey: "sk-member-one-demo-key",
      note: "示例成员，请在 API_KEY_MEMBERS 中替换",
      color: palette[0],
    },
    {
      id: "member-2",
      name: "Member Two",
      apiKey: "sk-member-two-demo-key",
      note: "示例成员",
      color: palette[1],
    },
    {
      id: "member-3",
      name: "Member Three",
      apiKey: "sk-member-three-demo-key",
      note: "示例成员",
      color: palette[2],
    },
  ];
}

export function maskApiKey(apiKey: string): string {
  if (apiKey.length <= 10) {
    return `${apiKey.slice(0, 2)}...${apiKey.slice(-2)}`;
  }

  return `${apiKey.slice(0, 6)}...${apiKey.slice(-4)}`;
}

export function findMemberByApiKey(apiKey: string | undefined, members: MemberConfig[]): MemberConfig | null {
  if (!apiKey) {
    return null;
  }

  return members.find((member) => member.apiKey === apiKey || apiKey.includes(member.apiKey) || member.apiKey.includes(apiKey)) ?? null;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "") || "member";
}
