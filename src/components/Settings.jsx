import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card"

export function Settings({ onSave, onClose }) {
    const [apiKey, setApiKey] = useState("")

    useEffect(() => {
        const stored = localStorage.getItem("gitube_api_key")
        if (stored) setApiKey(stored)
    }, [])

    const handleSave = () => {
        localStorage.setItem("gitube_api_key", apiKey)
        if (onSave) onSave(apiKey)
    }

    return (
        <Card className="w-full shadow-lg border-2 border-border">
            <CardHeader>
                <CardTitle>Configuration</CardTitle>
                <CardDescription>Enter your YouTube Data API v3 key.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="grid w-full items-center gap-4">
                    <div className="flex flex-col space-y-1.5">
                        <Label htmlFor="apiKey">API Key</Label>
                        <Input
                            id="apiKey"
                            placeholder="AIza..."
                            value={apiKey}
                            onChange={(e) => setApiKey(e.target.value)}
                            type="password"
                            className="font-mono"
                        />
                    </div>
                </div>
            </CardContent>
            <CardFooter className="flex justify-between">
                <Button variant="ghost" onClick={onClose}>Cancel</Button>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={() => { setApiKey(""); localStorage.removeItem("gitube_api_key"); if (onSave) onSave("") }}>Clear</Button>
                    <Button onClick={handleSave}>Save Key</Button>
                </div>
            </CardFooter>
        </Card>
    )
}
