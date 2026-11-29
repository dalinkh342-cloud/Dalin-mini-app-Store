export const navLabel=Object.freeze({shop:'navShop',myApps:'navApps',messages:'navMessages',orders:'navOrders',profile:'navProfile',owner:'navOwner',developer:'navDeveloper'});
const paths={plus:['M12 5v14M5 12h14'],media:['M3 3h18v18H3z','M3 17l6-6 4 4 4-6 4 5'],marketing:['M3 9v6h4l11 5V4L7 9z','M7 15l2 6'],tag:['M3 3h8l10 10-8 8L3 11z','M7 7h.01'],star:['m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z'],wallet:['M3 5h18v15H3z','M21 10h-7v5h7'],chart:['M4 3v18h17','M8 17v-5M13 17V8M18 17V4'],activity:['M2 12h5l3-8 4 16 3-8h5'],bell:['M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9','M10 21h4'],shop:['M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z'],myApps:['M3 3h7v7H3z','M14 3h7v7h-7z','M3 14h7v7H3z','M14 14h7v7h-7z'],messages:['M20.5 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.8-4.1A8.5 8.5 0 1 1 20.5 11.5Z'],orders:['M5 3h14v18l-3-2-4 2-4-2-3 2z','M9 8h6M9 12h6'],profile:['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z','M4 21v-2a8 8 0 0 1 16 0v2'],owner:['M3 3h18v18H3z','M3 9h18M10 9v12'],developer:['M8 6 3 12l5 6M16 6l5 6-5 6M14 4l-4 16']};
export function navIcon(key,doc=document){
 const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:'24',height:'24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))svg.setAttribute(k,v);
 for(const value of paths[key]||paths.shop){const p=doc.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',value);svg.append(p);}
 return svg;
}
