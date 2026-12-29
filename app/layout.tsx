import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { hasStalwartAdministratorRole } from "@/lib/server/stalwart/auth";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";
import "./globals.css";

export const metadata: Metadata = {
  title: "Aurion Admin Console",
  description: "Manage Aurion users.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) redirect("/api/auth/login");

  let session: Awaited<ReturnType<typeof verifySessionToken>>;
  try {
    session = await verifySessionToken(token);
  } catch {
    redirect("/api/auth/login");
  }

  const isAdministrator = await hasStalwartAdministratorRole(session.username);
  if (!isAdministrator){
      if(process.env.WEBMAIL_DOMAIN){
        redirect('https://' + process.env.WEBMAIL_DOMAIN);
    }else{
      redirect("/api/auth/access-denied");
    }
  }
  return (
    <html lang="en">
      <body className="m-0 bg-bg font-sans text-foreground">{children}</body>
    </html>
  );
}
