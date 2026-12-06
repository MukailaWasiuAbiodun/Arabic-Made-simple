//useState() life cycle hooks
import { useState } from "react"

function ColorChange(){
const colors= ["red", "green", "blue", "purple", "orange"]

const [ColorChange, setColorChange]=useState (
    [
        {name: "Color 1", color: "red"},
        {name: "Color 2", color: "blue"},
        {name: "Color 3", color: "green"}
    ]
)

const HandleColorChange = (index: number, newColor: string) => {
    const updated=[...ColorChange]
    updated[index].color=newColor
setColorChange( updated)

}



    return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-gray-100 p-6 ">
            <h1 className="text-2xl font-bold mb-6">Color |Change</h1>

            <div>
            {ColorChange.map((colorchange, index) => (
                <div key={index} className="flex flex-col items-center gap-3">
                    <div className="w-40 h-24 flex items-center justify-center rounded-2xl
                    shadow-lg text-white font-semibold"
                    style={{backgroundColor:colorchange.color}}>
                        {colorchange.name}

                    </div>
                    <select className="p-2 rounded-lg border"
                    value={colorchange.color}
                    onChange={(e)=>HandleColorChange(index, e.target.value)}>
                    {colors.map((color)=>(
                        <option key={color} value={color}>{color}</option>
                    ))}
                    </select>

                </div>
            ))}

        </div>
        </div>
    )
}

export default ColorChange