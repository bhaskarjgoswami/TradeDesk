import React, { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { AuthProvider, useAuth } from '../lib/AuthContext';
import ErrorBoundary from '../components/ErrorBoundary';
import Billing from '../pages/Billing';
import styles from '../styles.css?inline';
import { createBillingHost } from './billingHost';

function MembershipSync({onChange}) {
  const {tier,tierStatus}=useAuth();
  useEffect(()=>{if(tierStatus==='ready')onChange?.();},[tier,tierStatus,onChange]);
  return null;
}
function BillingPanel(){
  const {loading}=useAuth();
  return loading?<div className="page-loading" role="status">Loading…</div>:<Billing embedded />;
}
export function mountBilling(host,onMembershipChange) {
  const {mount}=createBillingHost(host,styles+`
    :host{display:block;font:inherit;color:var(--txt)}
    .billing-surface{min-height:0}
    .billing-page{min-height:calc(100dvh - 64px);max-width:1200px;padding:0 36px 24px}
    @media(max-width:900px){.billing-page .plan-grid{grid-template-columns:1fr}.billing-page .plan-card{min-height:0}.billing-page .featured .pc-feats{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:620px){.billing-page{padding:0 20px 24px}.billing-page .featured .pc-feats{grid-template-columns:1fr}}
    /* Book view two-page spread: heading and switch on the left page, Free left, Pro right, nothing on the spine */
    @media(min-width:1180px){
      :host([data-book]) .billing-page{max-width:none!important;margin:0!important;padding:30px 80px 48px!important}
      :host([data-book]) .billing-page .billing-heading{justify-content:flex-start!important;align-items:flex-start!important;text-align:left!important;padding:0 0 20px!important;max-width:calc((100% - var(--gut,112px))/2)}
      :host([data-book]) .billing-page .billing-heading h1{text-align:left!important;margin:0!important}
      :host([data-book]) .billing-page .bill-bar{flex-direction:column!important;align-items:flex-start!important;justify-content:flex-start!important;gap:10px!important;max-width:calc((100% - var(--gut,112px))/2);margin-bottom:28px!important}
      :host([data-book]) .billing-page .bill-controls{justify-content:flex-start!important}
      :host([data-book]) .billing-page .plan-grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;gap:0 var(--gut,112px)!important}
      :host([data-book]) .billing-page .featured .pc-feats{grid-template-columns:1fr!important}
    }
  `);
  // Mirror the journal's book view onto the host so the shadow styles above can see it.
  const syncBook=()=>host.toggleAttribute('data-book',document.documentElement.hasAttribute('data-book'));
  syncBook();new MutationObserver(syncBook).observe(document.documentElement,{attributes:true,attributeFilter:['data-book']});
  createRoot(mount).render(<AuthProvider><ErrorBoundary><MembershipSync onChange={onMembershipChange}/><BillingPanel /></ErrorBoundary></AuthProvider>);
}
