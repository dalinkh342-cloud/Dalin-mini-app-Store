export const workspaceRoutes=Object.freeze({customer:Object.freeze(['shop','myApps','messages','orders','profile']),developer:Object.freeze(['developer']),owner:Object.freeze(['owner','orders','messages']),sales:Object.freeze(['messages'])});
export function availableWorkspaces(session){return ['customer','developer',...(session?.owner?['owner']:session?.seller?['sales']:[])];}
export function workspaceFor(route,current,session){
 const allowed=availableWorkspaces(session);
 if(!allowed.includes(current))current='customer';
 if(workspaceRoutes[current].includes(route))return current;
 if(route==='owner'&&allowed.includes('owner'))return 'owner';
 if(route==='developer')return 'developer';
 if(workspaceRoutes.customer.includes(route))return 'customer';
 return current;
}
