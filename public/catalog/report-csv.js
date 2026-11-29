export function csvCell(value){
 if(typeof value==='number')return Number.isFinite(value)?String(value):'';
 let text=String(value??'');
 if(/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(text))text="'"+text;
 return '"'+text.replaceAll('"','""')+'"';
}
export const csvText=rows=>'\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
