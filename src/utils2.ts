export function stringIsHtml(str?: string) {
    if (!str || str.indexOf("<") < 0 || str.indexOf(">") < 0)
        return false;
    // const a = document.createElement('div');
    // a.innerHTML = message.message;
    // for (var c = a.childNodes, i = c.length; i--; ) {
    //     if (c[i].nodeType == 1) return true; 
    // }
    return true;
}

export function getCookies(): any {
    return document.cookie.split(';')
        .reduce((cookieObject, cookieString) => {
            const splitCookie = cookieString.split('=').map((cookiePart) => cookiePart.trim())
            const k = splitCookie[0];
            try {
                cookieObject[k] = JSON.parse(splitCookie[1]);
            } catch (error) {
                cookieObject[k] = splitCookie[1];
            }
            return cookieObject;
        }, {} as { [key: string ]: object | string });
}

export function getCookie(key: string): any {
    return getCookies()[key];
}