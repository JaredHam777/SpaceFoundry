import releases from "../changelog.json";

const latest=releases[0];
const key="foundry.release.seen";

export function changelog() {
  const dialog=document.createElement("dialog");
  dialog.id="changes";
  dialog.setAttribute("aria-labelledby","log-title");
  dialog.innerHTML=`<header><h2 id="log-title">What’s new</h2><form method="dialog"><button autofocus>Close ×</button></form></header>
    <main>${releases.map(({id,date,title,changes})=>`<article>
      <small>v${id} &nbsp; / &nbsp; ${date}</small>
      <h3>${title}</h3><ul>${changes.map(note=>"<li>"+note+"</li>").join("")}</ul>
    </article>`).join("")}</main>`;
  document.body.append(dialog);
  const open=()=>{
    dialog.showModal();
    dialog.querySelector("main").scrollTop=0;
  };
  dialog.onclose=()=>{
    try { localStorage.setItem(key,latest.id); } catch { /* local storage disabled */ }
  };
  try {
    if(localStorage.getItem(key)!==latest.id) open();
  } catch { /* The manual menu is always available. */ }
  return open;
}
