import { useEffect, useRef, useState } from 'react';
import { BookingEvent } from '../types';

const MAX_SHOWN=5;
export function useNotifications(token:string,userId:number): {events:BookingEvent[];receivedCount:number} {
  const [events,setEvents]=useState<BookingEvent[]>([]);
  const [receivedCount,setReceivedCount]=useState(0);
  const seen=useRef(new Set<string>());
  const storageKey=`cutslot.seenEvents.${userId}`;
  useEffect(()=>{
    // Keep acknowledged event IDs across refreshes and reconnections in this browser tab.
    try { const saved=JSON.parse(sessionStorage.getItem(storageKey)??'[]');if(Array.isArray(saved))seen.current=new Set(saved.filter((x:unknown)=>typeof x==='string')); } catch { /* storage is optional */ }
    let stopped=false;let socket:WebSocket|undefined;let timer:ReturnType<typeof setTimeout>|undefined;let delay=1000;
    function connect() {
      if(stopped)return;
      const protocol=window.location.protocol==='https:'?'wss':'ws';
      const ws=new WebSocket(`${protocol}://${window.location.host}/ws`);socket=ws;
      ws.onopen=()=>ws.send(JSON.stringify({type:'auth',token}));
      ws.onmessage=message=>{
        if(stopped)return;
        let event:BookingEvent|{type:'auth.ok'};
        try{event=JSON.parse(message.data);}catch{return;}
        if(event.type==='auth.ok'){delay=1000;setReceivedCount(n=>n+1);return;}
        if(event.type!=='booking.status_changed'||typeof event.eventId!=='string')return;
        if(!seen.current.has(event.eventId)){
          seen.current.add(event.eventId);try { sessionStorage.setItem(storageKey,JSON.stringify([...seen.current])); } catch { /* still deduplicate in memory */ }setEvents(old=>[event,...old].slice(0,MAX_SHOWN));setReceivedCount(n=>n+1);
        }
        // Acknowledge duplicates too: a previous acknowledgement may have been lost.
        if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify({type:'booking.ack',eventId:event.eventId}));
      };
      ws.onclose=e=>{if(!stopped&&e.code!==4401){timer=setTimeout(connect,delay);delay=Math.min(delay*2,30000);}};
      ws.onerror=()=>ws.close();
    }
    connect();return()=>{stopped=true;if(timer)clearTimeout(timer);socket?.close();};
  },[token,storageKey]);
  return {events,receivedCount};
}
