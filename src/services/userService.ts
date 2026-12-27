import { readDatabase, writeDatabase } from "@/lib/db/storageAdapter";
import { DbUser, EmergencyContact } from "@/lib/db/schema";

export function getActiveUserProfile(fallbackEmail?: string, fallbackName?: string): DbUser {
  const db = readDatabase();
  if (fallbackEmail) {
    const found = db.users.find(
      (u) => u.email.toLowerCase() === fallbackEmail.toLowerCase()
    );
    if (found) return found;
  }
  if (db.users.length > 0) {
    return db.users[0];
  }

  const created: DbUser = {
    id: `usr-${Date.now()}`,
    name: fallbackName || "Aditi Rao",
    phone: "+91 9826011223",
    email: fallbackEmail || "aditi.rao@manit.ac.in",
    verifiedStatus: "verified",
    livenessScore: 95,
    emergencyContacts: [],
    createdAt: new Date().toISOString(),
  };
  db.users.push(created);
  writeDatabase(db);
  return created;
}

export function upsertUserVerification(input: {
  id?: string;
  name: string;
  email: string;
  phone?: string;
  verifiedStatus: "verified" | "pending" | "rejected";
  livenessScore: number;
}): DbUser {
  const db = readDatabase();
  const idx = db.users.findIndex(
    (u) => u.email.toLowerCase() === input.email.toLowerCase()
  );

  if (idx >= 0) {
    const updated: DbUser = {
      ...db.users[idx],
      name: input.name || db.users[idx].name,
      phone: input.phone || db.users[idx].phone,
      verifiedStatus: input.verifiedStatus,
      livenessScore: input.livenessScore,
    };
    db.users[idx] = updated;
    writeDatabase(db);
    return updated;
  }

  const defaultContacts = db.users[0]?.emergencyContacts || [
    {
      id: "ec-default-1",
      name: "Family Guardian",
      relation: "Guardian",
      phone: "+919826011001",
      notifyVia: "WhatsApp",
    },
  ];

  const created: DbUser = {
    id: input.id || `usr-${Date.now()}`,
    name: input.name,
    phone: input.phone || "+91 9826011223",
    email: input.email,
    verifiedStatus: input.verifiedStatus,
    livenessScore: input.livenessScore,
    emergencyContacts: defaultContacts,
    createdAt: new Date().toISOString(),
  };

  db.users.unshift(created);
  writeDatabase(db);
  return created;
}

export function getEmergencyContacts(userId?: string): EmergencyContact[] {
  const db = readDatabase();
  const user = userId
    ? db.users.find((u) => u.id === userId) || db.users[0]
    : db.users[0];
  return user?.emergencyContacts || [];
}

export function addEmergencyContact(
  userId: string,
  contact: Omit<EmergencyContact, "id">
): EmergencyContact[] {
  const db = readDatabase();
  const idx = db.users.findIndex((u) => u.id === userId);
  const targetIdx = idx >= 0 ? idx : 0;
  if (!db.users[targetIdx]) return [];

  const newContact: EmergencyContact = {
    ...contact,
    id: `ec-${Date.now()}`,
  };
  db.users[targetIdx].emergencyContacts.push(newContact);
  writeDatabase(db);
  return db.users[targetIdx].emergencyContacts;
}
