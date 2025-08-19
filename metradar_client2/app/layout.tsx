import "./globals.css";
export const metadata = { title: "METRADAR — Demo bez konfiguracji", description: "Wgraj CSV i zobacz analitykę — bez bazy i env."};
export default function RootLayout({ children }:{children:React.ReactNode}){
  return <html lang="pl"><body><div className="container">{children}<footer className="mt-10 text-sm text-gray-500">© {new Date().getFullYear()} METRADAR</footer></div></body></html>;
}
