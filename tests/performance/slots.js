import http from 'k6/http';
import { check, sleep } from 'k6';

const base = __ENV.BASE_URL || 'http://localhost:3000';
export const options = {
  scenarios: { slot_search: { executor: 'constant-vus', vus: 50, duration: '60s' } },
  thresholds: {
    'http_req_duration{endpoint:slot_search}': ['p(95)<500'],
    'http_req_failed{endpoint:slot_search}': ['rate<0.01'],
    checks: ['rate==1'],
  },
};
export function setup() {
  const login = http.post(`${base}/auth/login`, JSON.stringify({ email: __ENV.TEST_EMAIL || 'omar@cutslot.test', password: __ENV.TEST_PASSWORD || 'Password123!' }), { headers: { 'Content-Type': 'application/json' } });
  if(login.status!==200) throw new Error('Login failed; seed the local demo database or configure TEST_EMAIL and TEST_PASSWORD.');
  const token=login.json('token');
  const headers={Authorization:`Bearer ${token}`};
  const services=http.get(`${base}/services`,{headers});
  if(services.status!==200 || !services.json('services').length) throw new Error('An active service is required.');
  const serviceId=Number(__ENV.SERVICE_ID || services.json('services.0.id'));
  return {token,serviceId};
}
export default function(data) {
  const r=http.get(`${base}/services/${data.serviceId}/slots`, { headers:{Authorization:`Bearer ${data.token}`}, tags:{endpoint:'slot_search'} });
  check(r,{'HTTP 200':x=>x.status===200,'slots response':x=>{try{return Array.isArray(x.json('slots'));}catch{return false;}}});
  sleep(0.2);
}
