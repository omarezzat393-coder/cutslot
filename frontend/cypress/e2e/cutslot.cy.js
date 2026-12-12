const password='Password123!';
function login(email, pass=password) {
  cy.get('input[type=email]').type(email);
  cy.get('input[type=password]').type(pass,{log:false});
  cy.contains('button','Sign in').click();
  cy.contains('button','Sign out').should('be.visible');
}
function logout(){cy.contains('button','Sign out').click();cy.contains('button','Sign in').should('be.visible');}
function section(name){return cy.contains('section.card > h2',name).parent();}
function localTime(date){return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);}

describe('CutSlot full browser flow (fresh demo data, AUTO_CONFIRM=false)',()=>{
  it('creates a service, barber and slot, books, confirms offline, receives retried notification and cancels',()=>{
    const stamp=Date.now();const service=`E2E Cut ${stamp}`;const barber=`E2E Barber ${stamp}`;const email=`e2e-${stamp}@cutslot.test`;
    const time=localTime(new Date(Date.now()+72*3600000));
    cy.visit('/');login('admin@cutslot.test');
    section('Services').within(()=>{cy.contains('label','Service name').find('input').type(service);cy.contains('label','Base price').find('input').clear().type('32.50');cy.contains('button','Save service').click();cy.contains('li',service).should('exist');});
    section('Staff accounts').within(()=>{cy.contains('label','Barber name').find('input').type(barber);cy.contains('label','Barber email').find('input').type(email);cy.contains('label','Password').find('input').type(password,{log:false});cy.contains('button','Save barber').click();cy.contains('li',email).should('exist');});
    section('Availability slots').within(()=>{cy.contains('label','Slot service').find('select').select(service);cy.contains('label','Assigned barber').find('select').select(barber);cy.get('input[type=datetime-local]').type(time);cy.contains('button','Save slot').click();cy.contains('li',service).should('exist');});
    logout();login('omar@cutslot.test');
    cy.contains('strong',service).click();
    cy.intercept('POST','/api/bookings').as('book');
    section('Pick a free slot').contains('button',barber).click();
    cy.wait('@book').its('response.statusCode').should('eq',201);
    section('My bookings').contains('tr',service).should('contain','PENDING');
    logout();login(email);
    cy.contains('button','Show all dates').click();
    section('My schedule').contains('tr',service).contains('button','Confirm').click();
    section('My schedule').contains('tr',service).should('contain','CONFIRMED').contains('button','Complete').should('be.disabled');
    logout();login('omar@cutslot.test');
    section('My bookings').contains('tr',service).should('contain','CONFIRMED');
    section('Live updates').contains('li','changed from PENDING to CONFIRMED').should('contain',service);
    section('My bookings').contains('tr',service).contains('button','Cancel').click();
    section('My bookings').contains('tr',service).should('contain','CANCELLED');
    cy.contains('strong',service).click();section('Pick a free slot').contains('button',barber).should('exist');
  });
  it('completes a historical appointment after the visit and blocks a bad login',()=>{
    cy.visit('/');cy.get('input[type=email]').type('karim@cutslot.test');cy.get('input[type=password]').type('wrong');cy.contains('button','Sign in').click();cy.contains('Incorrect email or password').should('be.visible');
    cy.get('input[type=password]').clear().type(password,{log:false});cy.contains('button','Sign in').click();cy.contains('button','Show all dates').click();
    section('My schedule').contains('tr','Sara Customer').contains('button','Complete').click();
    section('My schedule').contains('tr','Sara Customer').should('contain','COMPLETED');
  });
});
