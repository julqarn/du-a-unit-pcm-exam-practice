import { Hind_Siliguri, Anek_Bangla } from "next/font/google";
import "./globals.css";

const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-hind",
});

const anekBangla = Anek_Bangla({
  subsets: ["bengali", "latin"],
  weight: ["400", "600", "700"],
  variable: "--font-anek",
});

export const metadata = {
  title: "DU A Unit PCM Exam Practice",
  description:
    "Dhaka University A Unit Physics, Chemistry and Higher Math question bank with timed exams, quizzes and written practice.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="bn" className={`${hindSiliguri.variable} ${anekBangla.variable}`}>
      <body>{children}</body>
    </html>
  );
}
