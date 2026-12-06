import React, { useState } from 'react';    

export default function ProductDropdown(){


    const products=[
        {id: 1, name:"Laptop"},
        {id: 2, name: "Smart Phone"},
        {id:3, name: "Head Phones"},
        {id: 4, name: "Keyboard"},
        {id:5, name:"Monitor"}
    ]

    const [selectedProduct, setSelectedProduct] = useState(" ");
    const handleChange = (event: { target: 
         { value: React.SetStateAction<string>; }; })=>{
        setSelectedProduct(event.target.value);
    }

    return (
        <div className='flex flex-col items-start p-4'>
            <label htmlFor="product" className="mb-2 font-semibold text-gray-700">
                Select a product:

            </label>
            <select
                id="product"
                value={selectedProduct}
                onChange={handleChange}
                className="border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
                <option value=" ">Choose a product</option>
                {products.map((product) => (
                    <option key={product.id} value={product.id}>
                        {product.name}
                    </option>
                ))}
            </select>

            {selectedProduct !== " " && (
                <p className="mt-2 text-gray-600">
                    You selected: {products.find((p) => p.id === parseInt(selectedProduct))?.name}
                </p>
            )}

        </div>
    )
    }