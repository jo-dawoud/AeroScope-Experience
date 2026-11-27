import fs from "node:fs";
import path from "node:path";
import Experience from "@/components/Experience";
import team from "@/data/team.json";
export default function Home() {
  const codes = ["python-cleaning.py", "python-eda.py", "sql-kpi.sql"].map(
    (f) =>
      fs.readFileSync(path.join(process.cwd(), "references/code", f), "utf8"),
  );
  const portraits = Object.fromEntries(
    team.people.map((p) => [
      p.id,
      fs.existsSync(path.join(process.cwd(), "public", p.image))
        ? p.image
        : team.placeholder,
    ]),
  );
  return <Experience codes={codes} portraits={portraits} />;
}
