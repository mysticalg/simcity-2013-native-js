// Native parent identity and per-parent order come from the recovered palette.
// A building-editor entry is never promoted into a service root inventory.
export function nativeServiceCategory(graph,service,preferred){
 const ids=graph?.services?.[service]??[];
 return graph?.categories?.[ids.includes(preferred)?preferred:ids[0]]??null;
}
export function nativeCategoryItems(graph,category){
 return (category?.items??[]).map(item=>graph.entries[item.entry]);
}
export function nativeCategoryAssets(graph,category,catalog){
 const assets=new Map(catalog.map(asset=>[asset.id,asset]));
 return nativeCategoryItems(graph,category).map(item=>assets.get(item.asset)).filter(Boolean);
}
