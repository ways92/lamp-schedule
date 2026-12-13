import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcrypt";
import { prisma } from "@/lib/prisma";
import { NextAuthOptions } from "next-auth";

// 7 hari dalam detik
const expiredToken = 7 * 24 * 60 * 60;

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt", // Gunakan "jwt" sebagai nilai yang valid
    maxAge: expiredToken,
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Invalid email or password");
        }

        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
        });

        // Pesan sama untuk email tak terdaftar & password salah, agar penyerang tidak bisa menebak email yang terdaftar.
        const isValid = user ? await bcrypt.compare(credentials.password, user.password) : false;
        if (!user || !isValid) {
          throw new Error("Invalid email or password");
        }

        // Jangan sertakan hash password di objek user yang diteruskan ke NextAuth.
        return { id: user.id, name: user.name, email: user.email };
      },
    }),
  ],
  secret: process.env.NEXTAUTH_SECRET,
  callbacks: {
    async session({ session, token }) {
      session.user.id = token.sub as string;
      return session;
    },
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.exp = Math.floor(Date.now() / 1000) + expiredToken; // Expire dalam 7 hari
      }
      return token;
    },
  },
  pages: {
    signIn: "/login",
  },
};