import { LocaleScope } from "@/components/locale-scope";

export default function DoorLayout({ children }: { children: React.ReactNode }) {
  return <LocaleScope>{children}</LocaleScope>;
}
