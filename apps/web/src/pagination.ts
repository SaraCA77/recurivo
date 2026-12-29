export const OVERVIEW_PAGE_SIZE=5;
export function paginate<T>(items:readonly T[],requestedPage:number,pageSize=OVERVIEW_PAGE_SIZE){
 const total=items.length;
 const pages=Math.max(1,Math.ceil(total/pageSize));
 const page=Math.min(pages,Math.max(1,requestedPage));
 const offset=(page-1)*pageSize;
 return {page,pages,total,first:total?offset+1:0,last:Math.min(offset+pageSize,total),items:items.slice(offset,offset+pageSize)};
}
