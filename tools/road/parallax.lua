local pm=dofile("reports/atlas/parallax/parallax motion pro/lib/pm_evenout.lua")
for _,dist in ipairs({36,96,168,336,576,1320}) do
  local offsets={0}
  for _,d in ipairs(pm.GetPixelsPerFrameTable(dist,240)) do
    offsets[#offsets+1]=offsets[#offsets]+d
  end
  print(dist,table.concat(offsets,","))
end