import { createServer } from 'node:http';
import { AddressInfo } from 'node:net';
import { randomUUID } from 'node:crypto';
import { WebSocket } from 'ws';
import { WebSocketNotifier } from '../../src/notifications/webSocketNotifier';
import { BookingStatusChangedEvent } from '../../src/notifications/events';
import { Delivery, DeliveryStore } from '../../src/notifications/outbox';
import { JwtTokenService } from '../../src/services/tokenService';

// A real local WebSocket server with an in-memory delivery store, no PostgreSQL required.
it('retries an unacknowledged event and stops after the intended recipient acknowledges it', async () => {
  const server=createServer();
  const tokens=new JwtTokenService('notification-test-secret',60);
  const event:BookingStatusChangedEvent={eventId:randomUUID(),type:'booking.status_changed',bookingId:1,previousStatus:'PENDING',newStatus:'CONFIRMED',serviceName:'Haircut',startsAt:new Date(),customerId:1,staffId:2,occurredAt:new Date()};
  let pending:Delivery|null={eventId:event.eventId,userId:1,payload:event,attempts:0};
  const store:DeliveryStore={
    due:async()=>pending?[pending]:[],
    defer:async()=>{if(pending)pending.attempts++;},
    acknowledge:async(id,userId)=>{if(pending?.eventId===id&&pending.userId===userId)pending=null;},
    expedite:async()=>{},
  };
  const notifier=new WebSocketNotifier(server,tokens,store);
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  const address=server.address() as AddressInfo;
  const client=new WebSocket(`ws://127.0.0.1:${address.port}/ws`);
  try {
    const received:string[]=[];
    await new Promise<void>((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(new Error('WebSocket retry timed out')),6500);
      client.on('error',error=>{clearTimeout(timeout);reject(error);});
      client.on('open',()=>client.send(JSON.stringify({type:'auth',token:tokens.sign({id:1,role:'CUSTOMER'})})));
      client.on('message',raw=>{
        const m=JSON.parse(raw.toString());
        if(m.type!=='booking.status_changed')return;
        received.push(m.eventId);
        if(received.length===2){client.send(JSON.stringify({type:'booking.ack',eventId:m.eventId}));clearTimeout(timeout);resolve();}
      });
    });
    await new Promise(resolve=>setTimeout(resolve,150));
    expect(received).toEqual([event.eventId,event.eventId]);
    expect(pending).toBeNull();
  } finally {client.terminate();notifier.close();await new Promise<void>(resolve=>server.close(()=>resolve()));}
},10000);
