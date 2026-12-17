/** The event that ends the hold, sent once the page's own code runs. */
export const RELEASE_FORM_HOLD = 'pravaha:release-form-hold'

/**
 * An inline script that stops the browser sending a form that names neither
 * `method` nor `action`, until the page's own code runs. Such a form is sent
 * by its code; sent by the browser first, it would put its fields, a password
 * among them, in the address. A form with an `action`, React's form actions
 * among them, is left to the browser and to React. The site layout puts it
 * at the top of `<body>`, so it runs as the page loads; `ReleaseFormHold`
 * ends it after hydration, and a page whose scripts never run stays held.
 */
export const HOLD_FORMS_WITHOUT_METHOD = `(function(){function h(e){var f=e.target;if(f instanceof HTMLFormElement&&!f.hasAttribute('method')&&!f.hasAttribute('action'))e.preventDefault()}document.addEventListener('submit',h,true);document.addEventListener('${RELEASE_FORM_HOLD}',function(){document.removeEventListener('submit',h,true)},{once:true})})()`
