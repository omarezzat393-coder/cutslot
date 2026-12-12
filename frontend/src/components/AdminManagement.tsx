import { FormEvent, useState } from 'react';
import { api } from '../api';
import { useAsyncData } from '../hooks/useAsyncData';
import { formatDateTime, formatPrice } from '../format';
import { Service, ServiceInput, StaffAccount, StaffInput, ManagedSlot } from '../types';

const emptyService: ServiceInput = { name:'',durationMinutes:30,basePrice:25,active:true };
const emptyStaff: StaffInput = { name:'',email:'',password:'',active:true };
const emptySlot = { serviceId:0,assignedStaffId:0,startsAt:'',active:true };
function localDateTime(iso: string) {
  const d = new Date(iso);
  return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
}

export function AdminManagement({token, refreshKey}: {token:string;refreshKey:number}) {
  const services = useAsyncData<Service[]>(() => api.listServices(token), [], `${token}-${refreshKey}`);
  const staff = useAsyncData<StaffAccount[]>(() => api.listStaff(token), [], `${token}-${refreshKey}`);
  const slots = useAsyncData<ManagedSlot[]>(() => api.listManagedSlots(token), [], `${token}-${refreshKey}`);
  const [serviceId,setServiceId] = useState<number|null>(null);
  const [service,setService] = useState<ServiceInput>(emptyService);
  const [staffId,setStaffId] = useState<number|null>(null);
  const [barber,setBarber] = useState<StaffInput>(emptyStaff);
  const [slotId,setSlotId] = useState<number|null>(null);
  const [slot,setSlot] = useState(emptySlot);
  const [message,setMessage] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [showHistory,setShowHistory] = useState(false);
  const resetService = () => { setServiceId(null);setService(emptyService); };
  const resetStaff = () => { setStaffId(null);setBarber(emptyStaff); };
  const resetSlot = () => { setSlotId(null);setSlot(emptySlot); };
  async function run(action:()=>Promise<unknown>,success:string,reset?:()=>void) {
    setBusy(true);setError('');setMessage('');
    try { await action();reset?.();setMessage(success);await Promise.all([services.reload(),staff.reload(),slots.reload()]); }
    catch(e) {setError(e instanceof Error ? e.message : 'Something went wrong.');}
    finally {setBusy(false);}
  }
  function saveService(e:FormEvent) {e.preventDefault();void run(()=>api.saveService(token,serviceId,service),'Service saved.',resetService);}
  function saveStaff(e:FormEvent) {e.preventDefault();const {password,...data}=barber;void run(()=>api.saveStaff(token,staffId,{...data,...(password?{password}:{})}),'Barber account saved.',resetStaff);}
  function saveSlot(e:FormEvent) {e.preventDefault();void run(()=>api.saveSlot(token,slotId,{...slot,startsAt:new Date(slot.startsAt).toISOString()}),'Availability saved.',resetSlot);}
  return <>
    {message && <p className="banner" role="status">{message}</p>}
    {error && <p className="error" role="alert">{error}</p>}
    <section className="card admin-section">
      <h2>Services</h2><p className="muted">Manage the service menu, duration and price. Deactivate rather than delete to preserve booking history.</p>
      {services.error && <p className="error">{services.error}</p>}
      <form className="admin-form" onSubmit={saveService}>
        <h3>{serviceId===null?'Add service':'Edit service'}</h3>
        <label>Service name<input value={service.name} onChange={e=>setService({...service,name:e.target.value})} required maxLength={120}/></label>
        <label>Duration (minutes)<input type="number" min="1" max="480" value={service.durationMinutes} onChange={e=>setService({...service,durationMinutes:Number(e.target.value)})} required/></label>
        <label>Base price<input type="number" min="0" step="0.01" max="99999999.99" value={service.basePrice} onChange={e=>setService({...service,basePrice:Number(e.target.value)})} required/></label>
        <label className="check-label"><input type="checkbox" checked={service.active} onChange={e=>setService({...service,active:e.target.checked})}/> Active service</label>
        <div className="admin-actions"><button disabled={busy}>Save service</button>{serviceId!==null&&<button type="button" className="secondary" onClick={resetService}>Cancel edit</button>}</div>
      </form>
      <ul className="service-list">{services.data.map(s=><li key={s.id}><span>{s.name} <em className="muted">{s.durationMinutes} min · {formatPrice(s.basePrice)} · {s.active?'active':'inactive'}</em></span><div className="admin-actions"><button className="secondary" type="button" onClick={()=>{const {id,...data}=s;setServiceId(id);setService(data);}}>Edit</button><button className="secondary" disabled={busy} onClick={()=>run(()=>api.setServiceActive(token,s.id,!s.active),'Service status updated.',serviceId===s.id?resetService:undefined)}>{s.active?'Deactivate':'Activate'}</button></div></li>)}</ul>
    </section>
    <section className="card admin-section">
      <h2>Staff accounts</h2><p className="muted">Create barber logins, update details, reset passwords or deactivate accounts.</p>
      {staff.error&&<p className="error">{staff.error}</p>}
      <form className="admin-form" onSubmit={saveStaff}>
        <h3>{staffId===null?'Add barber':'Edit barber'}</h3>
        <label>Barber name<input value={barber.name} onChange={e=>setBarber({...barber,name:e.target.value})} required maxLength={120}/></label>
        <label>Barber email<input type="email" value={barber.email} onChange={e=>setBarber({...barber,email:e.target.value})} required/></label>
        <label>{staffId===null?'Password':'New password (optional)'}<input type="password" autoComplete="new-password" minLength={8} maxLength={72} required={staffId===null} value={barber.password??''} onChange={e=>setBarber({...barber,password:e.target.value})}/></label>
        <label className="check-label"><input type="checkbox" checked={barber.active} onChange={e=>setBarber({...barber,active:e.target.checked})}/> Active account</label>
        <div className="admin-actions"><button disabled={busy}>Save barber</button>{staffId!==null&&<button type="button" className="secondary" onClick={resetStaff}>Cancel edit</button>}</div>
      </form>
      <ul className="service-list">{staff.data.map(s=><li key={s.id}><span>{s.name} <em className="muted">{s.email} · {s.active?'active':'inactive'}</em></span><button className="secondary" onClick={()=>{setStaffId(s.id);setBarber({name:s.name,email:s.email,active:s.active,password:''});}}>Edit</button></li>)}</ul>
    </section>
    <section className="card admin-section">
      <h2>Availability slots</h2><p className="muted">Add, edit or remove unused slots. Slots with booking history are protected.</p>
      {slots.error&&<p className="error">{slots.error}</p>}
      <form className="admin-form" onSubmit={saveSlot}>
        <h3>{slotId===null?'Add slot':'Edit slot'}</h3>
        <label>Slot service<select value={slot.serviceId||''} onChange={e=>setSlot({...slot,serviceId:Number(e.target.value)})} required><option value="">Choose a service</option>{services.data.map(s=><option key={s.id} value={s.id}>{s.name}{s.active?'':' (inactive)'}</option>)}</select></label>
        <label>Assigned barber<select value={slot.assignedStaffId||''} onChange={e=>setSlot({...slot,assignedStaffId:Number(e.target.value)})} required><option value="">Choose a barber</option>{staff.data.filter(s=>s.active||s.id===slot.assignedStaffId).map(s=><option key={s.id} value={s.id} disabled={!s.active}>{s.name}</option>)}</select></label>
        <label>Start time (local)<input type="datetime-local" value={slot.startsAt} onChange={e=>setSlot({...slot,startsAt:e.target.value})} required/></label>
        <label className="check-label"><input type="checkbox" checked={slot.active} onChange={e=>setSlot({...slot,active:e.target.checked})}/> Active slot</label>
        <div className="admin-actions"><button disabled={busy}>Save slot</button>{slotId!==null&&<button type="button" className="secondary" onClick={resetSlot}>Cancel edit</button>}</div>
      </form>
      <label className="check-label"><input type="checkbox" checked={showHistory} onChange={e=>setShowHistory(e.target.checked)}/> Show past slots</label>
      <ul className="service-list">{slots.data.filter(s=>showHistory||new Date(s.startsAt)>new Date()).map(s=><li key={s.id}><span>{s.serviceName} · {formatDateTime(s.startsAt)} <em className="muted">{s.staffName} · {s.active?'active':'inactive'}{s.hasBookings?' · history protected':''}</em></span><div className="admin-actions">{!s.hasBookings&&<><button className="secondary" disabled={new Date(s.startsAt)<=new Date()} onClick={()=>{setSlotId(s.id);setSlot({serviceId:s.serviceId,assignedStaffId:s.assignedStaffId,startsAt:localDateTime(s.startsAt),active:s.active});}}>Edit</button><button className="secondary" disabled={busy} onClick={()=>{if(window.confirm('Remove this unused slot?'))void run(()=>api.deleteSlot(token,s.id),'Slot removed.',slotId===s.id?resetSlot:undefined);}}>Delete</button></>}</div></li>)}</ul>
    </section>
  </>;
}
