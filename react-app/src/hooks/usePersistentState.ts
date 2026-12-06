import { useEffect, useState } from "react";
type Sanitizer<T> = (value: unknown) => T;
export function usePersistentState<T>(key:string,initial:T,sanitize:Sanitizer<T>=(value=>value as T)){const [value,setValue]=useState<T>(()=>{try{const raw=localStorage.getItem(key);return raw?sanitize(JSON.parse(raw)):initial;}catch{return initial;}});const [available,setAvailable]=useState(true);useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(value));setAvailable(true);}catch{setAvailable(false);}},[key,value]);return [value,setValue,available] as const;}
