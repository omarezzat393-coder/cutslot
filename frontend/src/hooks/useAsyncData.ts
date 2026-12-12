import { useCallback, useEffect, useRef, useState } from 'react';

/** Only the latest request may update the display, even if a previous query finishes later. */
export function useAsyncData<T>(load:()=>Promise<T>, initial:T, refreshKey:unknown) {
  const [data,setData]=useState<T>(initial);
  const [error,setError]=useState<string|null>(null);
  const version=useRef(0);
  const latestLoad=useRef(load);latestLoad.current=load;
  const reload=useCallback(async()=>{
    const request=++version.current;
    try{const result=await latestLoad.current();if(request===version.current){setData(result);setError(null);}}
    catch(e){if(request===version.current){setData(initial);setError(e instanceof Error?e.message:'Could not load data.');}}
  },[refreshKey]);
  useEffect(()=>{void reload();return()=>{version.current++;};},[reload]);
  return {data,error,reload};
}
