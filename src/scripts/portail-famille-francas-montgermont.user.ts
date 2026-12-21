// ==UserScript==
// @description  Aide pour utiliser le site par terrible du Portail Famille des Francas de Montgermont
// @match        https://www.mon-portail-famille.fr/*
// ==/UserScript==

if (document.location.pathname === "/client/") {
    document.location.pathname += 'francas-montgermont/';
}
