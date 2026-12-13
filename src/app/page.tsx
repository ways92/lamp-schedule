import { redirect } from "next/navigation";

// Halaman root tidak punya isi sendiri; arahkan ke menu utama.
export default function Home() {
  redirect("/dashboard");
}
