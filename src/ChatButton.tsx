export function ChatButton({ id, disabled, children, onClick }: 
    { id?: string, disabled?: boolean, children: string, onClick?: (id?: string) => void }) {
//text, text: string
    return <>
        <button 
            onClick={() => onClick && disabled != true && onClick(id)}
            style={{borderRadius: "25%", backgroundColor: "orange", display: "inline-block"}}>
            {children}
        </button>
    </>;
}