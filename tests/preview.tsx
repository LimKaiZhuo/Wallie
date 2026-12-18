import { createRoot } from "react-dom/client";
import { useState } from "react";
import { fixture } from "./lab";
import { Account } from "../app/wallie";
import { dateSG, type Wallet } from "../lib/model";
const store = fixture();
function Preview({ initial }: { initial: Wallet }) {
  const [data, setData] = useState(initial);
  return (
    <Account store={store} data={data} update={setData} today={dateSG()} />
  );
}
document.addEventListener("click", (e) => {
  if ((e.target as HTMLElement).closest("a")) e.preventDefault();
});
store
  .load()
  .then((initial) =>
    createRoot(document.getElementById("root")!).render(
      <Preview initial={initial} />,
    ),
  );
