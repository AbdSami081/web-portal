// import type { Metadata } from "next";
// import { Geist, Geist_Mono } from "next/font/google";
// import "./globals.css";
// import { Toaster } from "sonner";
// import { AuthProvider } from "@/context/authContext";

// // const geistSans = Geist({
// //   variable: "--font-geist-sans",
// //   subsets: ["latin"],
// // });

// // const geistMono = Geist_Mono({
// //   variable: "--font-geist-mono",
// //   subsets: ["latin"],
// // });

// export const metadata: Metadata = {
//   title: "SuperNova | Web Portal",
//   description: "Advanced Enterprise Portal for SAP Business One",
//   icons: {
//     icon: [
//       {
//         url: "/assets/icon.ico",
//         href: "/assets/icon.ico",
//       },
//     ],
//   },
// };

// import { SessionWatcher } from "@/components/shared/SessionWatcher";

// export default function RootLayout({
//   children,
// }: Readonly<{
//   children: React.ReactNode;
// }>) {
//   return (
//     <html lang="en" suppressHydrationWarning>
//       <AuthProvider>
//         <body
//           className={`${geistSans.variable} ${geistMono.variable} antialiased`}
//           suppressHydrationWarning
//         >
//           {children}
//           <Toaster position="top-right" richColors /> {/* Sonner container */}
//           <SessionWatcher />
//         </body>
//       </AuthProvider>
//     </html>
//   );
// }




import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";
import { AuthProvider } from "@/context/authContext";
import { SessionWatcher } from "@/components/shared/SessionWatcher";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "SuperNova | Web Portal",
  description: "Advanced Enterprise Portal for SAP Business One",
  icons: {
    icon: [
      {
        url: "/assets/icon.ico",
        href: "/assets/icon.ico",
      },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <AuthProvider>
        <body
          className={`${outfit.variable} antialiased`}
          suppressHydrationWarning
        >
          {children}
          <Toaster position="top-right" richColors />
          <SessionWatcher />
        </body>
      </AuthProvider>
    </html>
  );
}