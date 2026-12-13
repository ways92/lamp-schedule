"use server";

import { prisma } from "@/lib/prisma";
import bcrypt from "bcrypt";
import { z } from "zod";

// Server action bisa dipanggil langsung tanpa form, jadi input wajib divalidasi ulang di server.
const RegisterSchema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi").max(100, "Nama terlalu panjang"),
  email: z.string().trim().email("Format email tidak valid").max(254),
  // bcrypt hanya membaca 72 byte pertama, jadi password lebih panjang ditolak.
  password: z.string().min(8, "Kata sandi minimal 8 karakter").max(72, "Kata sandi maksimal 72 karakter"),
});

/** Daftarkan user baru. Mengembalikan pesan error (bukan throw) agar pesannya tetap terbaca di production. */
export async function registerUser(name: string, email: string, password: string): Promise<{ error?: string }> {
  const parsed = RegisterSchema.safeParse({ name, email, password });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const existingUser = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (existingUser) return { error: "Email sudah terdaftar" };

  const hashedPassword = await bcrypt.hash(parsed.data.password, 10);
  await prisma.user.create({
    data: { name: parsed.data.name, email: parsed.data.email, password: hashedPassword },
  });
  return {};
}