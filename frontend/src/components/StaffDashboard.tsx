import { useState } from 'react';
import { api } from '../api';
import { useAsyncData } from '../hooks/useAsyncData';
import { Booking } from '../types';
import { BookingTable } from './BookingTable';
import { AdminManagement } from './AdminManagement';

interface Props { token: string; refreshKey: number; isAdmin: boolean }
function today() { const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
function dayRange(day:string) { const from=new Date(`${day}T00:00:00`);const to=new Date(from);to.setDate(to.getDate()+1);return {from:from.toISOString(),to:to.toISOString()}; }

export function StaffDashboard({token,refreshKey,isAdmin}:Props) {
  const [message,setMessage]=useState<string|null>(null);
  const [day,setDay]=useState(today);
  const [all,setAll]=useState(isAdmin);
  const bookings=useAsyncData<Booking[]>(()=>api.listBookings(token,all?undefined:dayRange(day)),[],`${token}-${refreshKey}-${all}-${day}`);
  async function run(action:()=>Promise<unknown>,success:string) {
    try {await action();setMessage(success);} catch(e){setMessage(e instanceof Error?e.message:'Something went wrong.');}
    await bookings.reload();
  }
  return <>
    {message&&<p className="banner">{message}</p>}
    <section className="card">
      <h2>{isAdmin?'All bookings':'My schedule'}</h2>
      <div className="schedule-controls"><label>Schedule date<input type="date" value={day} onChange={e=>{if(e.target.value){setDay(e.target.value);setAll(false);}}}/></label><button className="secondary" onClick={()=>{setDay(today());setAll(false);}}>Today</button><button className="secondary" onClick={()=>setAll(!all)}>{all?'Show selected day':'Show all dates'}</button></div>
      {bookings.error&&<p className="error">{bookings.error}</p>}
      <BookingTable bookings={bookings.data} emptyMessage={all?'No bookings yet.':'No bookings for this date.'} renderActions={booking=><>
        {booking.status==='PENDING'&&<button onClick={()=>run(()=>api.confirmBooking(token,booking.id),'Booking confirmed.')}>Confirm</button>}
        {booking.status==='CONFIRMED'&&<button disabled={new Date(booking.startsAt)>new Date()} title="Available after appointment start" onClick={()=>run(()=>api.completeBooking(token,booking.id),'Booking completed.')}>Complete</button>}
      </>}/>
    </section>
    {isAdmin&&<AdminManagement token={token} refreshKey={refreshKey}/>}
  </>;
}
