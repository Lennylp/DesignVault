/*
 * DesignVault.psjs — standalone, read-only Photoshop UXP script (Photoshop 23.5+).
 * Loads DesignVault colors with a READ token and applies a chosen color as the
 * Photoshop foreground color. It does not modify the open document or swatches.
 */
const { app, core } = require("photoshop");
const API_ROOT = "https://priewe.info/wp-json/designvault/v1";

function dialog(title, build) {
  return (async () => {
    const node = document.createElement("dialog");
    node.style.cssText = "min-width:380px;padding:20px;color:#222;font:13px Arial,sans-serif";
    let result = null;
    node.addEventListener("cancel",(event)=>{event.preventDefault();node.close();});
    const heading = document.createElement("h2"); heading.textContent = title; heading.style.marginTop = "0"; node.appendChild(heading);
    build(node, (value) => { result = value; node.close(); });
    document.body.appendChild(node);
    // Photoshop destroys script-created UI when the script finishes, so keep
    // this script alive until the modal dialog closes.
    await node.uxpShowModal({ title, resize: "none", size: { width: 440, height: 500 } });
    node.remove();
    return result;
  })();
}
function button(label, onClick) {
  const el=document.createElement("button"); el.textContent=label; el.style.cssText="margin:8px 8px 0 0;padding:8px 12px"; el.addEventListener("click",onClick); return el;
}
function explainHttpError(response, body) {
  if (response.status===401) return "READ-Token ungültig oder widerrufen.";
  if (response.status===403) return "Dieses Token besitzt keine Leseberechtigung.";
  return body?.error?.message || "DesignVault-Anfrage fehlgeschlagen (HTTP "+response.status+").";
}
async function main() {
  const token=await dialog("DesignVault — Photoshop",(root,done)=>{
    const note=document.createElement("p");note.textContent="READ-Token eingeben. Das Token wird nur für diese Sitzung verwendet.";root.appendChild(note);
    const input=document.createElement("input");input.type="password";input.autocomplete="off";input.placeholder="dv_…";input.style.cssText="box-sizing:border-box;width:100%;padding:9px";root.appendChild(input);
    root.appendChild(button("Verbinden",()=>done(input.value.trim())));root.appendChild(button("Abbrechen",()=>done("")));
  });
  if(!token)return;
  let colors=[], repositoryName="Vault", versionNumber="?";
  try {
    const sessionResponse=await fetch(API_ROOT+"/session",{headers:{Authorization:"Bearer "+token,Accept:"application/json"}});
    const sessionBody=await sessionResponse.json();
    if(!sessionResponse.ok)throw new Error(explainHttpError(sessionResponse,sessionBody));
    const repo=sessionBody?.data?.repository;if(!repo?.id)throw new Error("Die API hat keinen gültigen Vault zurückgegeben.");repositoryName=repo.name||repo.id;
    const schemaResponse=await fetch(API_ROOT+"/repositories/"+encodeURIComponent(repo.id)+"/schema",{headers:{Authorization:"Bearer "+token,Accept:"application/json"}});
    const schemaBody=await schemaResponse.json();if(!schemaResponse.ok)throw new Error(explainHttpError(schemaResponse,schemaBody));
    const colorCategory=schemaBody?.data?.schema?.objectTypes?.color?.category;if(typeof colorCategory!=="string")throw new Error("Das Serverschema enthält keinen Farbtyp.");
    const response=await fetch(API_ROOT+"/repositories/"+encodeURIComponent(repo.id)+"/latest",{headers:{Authorization:"Bearer "+token,Accept:"application/json"}});
    const body=await response.json();if(!response.ok)throw new Error(explainHttpError(response,body));
    versionNumber=body?.data?.version?.version??"?";colors=Array.isArray(body?.data?.version?.snapshot?.[colorCategory])?body.data.version.snapshot[colorCategory]:[];
  } catch(error) { await app.showAlert(error?.message||"DesignVault ist nicht erreichbar.");return; }
  colors=colors.map(c=>c&&c.properties?{id:c.id,...c.properties}:null).filter(c=>c&&typeof c.name==="string"&&(Array.isArray(c.cmyk)||/^[\da-f]{6}$/i.test(String(c.hex||'').replace(/^#/,''))));
  if(!colors.length){await app.showAlert("Der Vault enthält keine Farben mit gültigem HEX-Wert.");return;}
  await dialog("DesignVault-Farben",(root,done)=>{
    const note=document.createElement("p");note.textContent=repositoryName+" · Version "+versionNumber+"\nFarbe auswählen, um sie als Photoshop-Vordergrundfarbe zu übernehmen.";root.appendChild(note);
    const list=document.createElement("div");list.style.cssText="max-height:360px;overflow:auto";root.appendChild(list);
    colors.forEach(color=>{
      const row=document.createElement("button");row.type="button";row.style.cssText="display:flex;align-items:center;gap:10px;width:100%;padding:9px;margin:3px 0;text-align:left";
      const swatch=document.createElement("span");let preview=color.hex||"#ddd";if(color.cmyk&&color.cmyk.length===4){const [c,m,y,k]=color.cmyk.map(n=>Number(n)/100);preview="rgb("+[c,m,y].map(n=>Math.round(255*(1-n)*(1-k))).join(",")+")";}if(color.hex)preview=color.hex;swatch.style.cssText="width:22px;height:22px;border:1px solid #999;background:"+preview;row.appendChild(swatch);
      const label=document.createElement("span");label.textContent=color.name+"  "+(color.rgb?"RGB "+color.rgb.join(" "):color.cmyk?"CMYK "+color.cmyk.join(" "):color.hex||color.pantone||color.ral||"Farbwert");row.appendChild(label);
      row.addEventListener("click",async()=>{try{await core.executeAsModal(async()=>{const value=new app.SolidColor();let rgb=null;if(color.hex){const h=String(color.hex).replace(/^#/,'');rgb=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16));}if(!rgb&&Array.isArray(color.cmyk)&&color.cmyk.length===4){const [c,m,y,k]=color.cmyk.map(n=>Number(n)/100);rgb=[c,m,y].map(n=>Math.round(255*(1-n)*(1-k)));}if(!rgb)throw new Error('Kein RGB- oder CMYK-Wert vorhanden.');value.rgb.red=rgb[0];value.rgb.green=rgb[1];value.rgb.blue=rgb[2];app.foregroundColor=value;},{commandName:"DesignVault: Vordergrundfarbe setzen"});done(true);await app.showAlert(color.name+" wurde als Vordergrundfarbe gesetzt.");}catch(error){await app.showAlert("Farbe konnte nicht angewendet werden: "+(error?.message||"unbekannter Fehler"));}});
      list.appendChild(row);
    });
    root.appendChild(button("Schließen",()=>done(false)));
  });
}
const { entrypoints } = require("uxp");
entrypoints.setup({
  commands: {
    openDesignVault: async () => { await main(); }
  }
});
