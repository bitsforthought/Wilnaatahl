namespace Wilnaatahl.ViewModel

open System

[<Measure>]
type cssPixel

[<Measure>]
type worldUnit

/// The projected bounds of a node in CSS pixels. The origin is at the canvas
/// top-left, so Y increases downward.
type ProjectedNodeBounds = {
    Left: float<cssPixel>
    Right: float<cssPixel>
    Top: float<cssPixel>
    Bottom: float<cssPixel>
}

/// The canvas dimensions in CSS pixels.
type CanvasDimensions = {| Width: float<cssPixel>; Height: float<cssPixel> |}

/// The top-centre CSS-pixel anchor and dimensionless scale for one label.
type LabelPlacement = { X: float<cssPixel>; Y: float<cssPixel>; Scale: float }

/// DOM dimensions measured in CSS pixels before the placement scale is applied.
type LabelSize = { Width: float<cssPixel>; Height: float<cssPixel> }

/// Numeric measurements for one projected node in a single layout frame.
type ProjectedNode = {
    Bounds: ProjectedNodeBounds
    ViewSpaceDepth: float<worldUnit>
    OcclusionDepth: float<worldUnit>
    PixelsPerWorldUnit: float<cssPixel / worldUnit>
    LabelSize: LabelSize option
}

/// Sphere centre Y increases upward in camera space, while PrincipalY increases
/// downward from the viewport top. FocalLength is in CSS pixels because it maps
/// a dimensionless camera-space slope to a pixel offset.
type SphereProjection = {
    CentreY: float<worldUnit>
    Radius: float<worldUnit>
    NearPlane: float<worldUnit>
    FocalLength: float<cssPixel>
    PrincipalY: float<cssPixel>
}

/// The placement and visibility derived for one projected node.
type LabelLayout = { Placement: LabelPlacement; Visible: bool }

module LabelPlacement =
    // The gap is a CSS-pixel tuning value, not a product-level minimum.
    let private labelGapPixels = 8.0<cssPixel>

    // This reference scale is world units per CSS pixel at the default viewport.
    let private labelWorldUnitsPerCssPixel = 0.0125<worldUnit / cssPixel>

    /// Places a label by its top-centre screen point and derives its dimensionless
    /// scale from the camera's CSS-pixels-per-world-unit measurement.
    let private placeAt
        (bottom: float<cssPixel>)
        (bounds: ProjectedNodeBounds)
        (pixelsPerWorldUnit: float<cssPixel / worldUnit>)
        : LabelPlacement = {
        X = (bounds.Left + bounds.Right) / 2.0
        Y = bottom + labelGapPixels
        Scale = pixelsPerWorldUnit * labelWorldUnitsPerCssPixel
    }

    let internal place
        (pixelsPerWorldUnit: float<cssPixel / worldUnit>)
        (bounds: ProjectedNodeBounds)
        : LabelPlacement =
        placeAt bounds.Bottom bounds pixelsPerWorldUnit

    let private scaledLabelRect (placement: LabelPlacement) (labelSize: LabelSize) : ProjectedNodeBounds =
        let width = labelSize.Width * placement.Scale
        let height = labelSize.Height * placement.Scale

        {
            Left = placement.X - width / 2.0
            Right = placement.X + width / 2.0
            Top = placement.Y
            Bottom = placement.Y + height
        }

    let private labelRect (placement: LabelPlacement) =
        function
        | Some labelSize when
            placement.Scale > 0.0
            && labelSize.Width > 0.0<cssPixel>
            && labelSize.Height > 0.0<cssPixel>
            ->
            Some(scaledLabelRect placement labelSize)
        | _ -> None

    let private rectanglesOverlap (first: ProjectedNodeBounds) (second: ProjectedNodeBounds) =
        first.Left < second.Right
        && second.Left < first.Right
        && first.Top < second.Bottom
        && second.Top < first.Bottom

    let private centreIsInside (container: ProjectedNodeBounds) (bounds: ProjectedNodeBounds) =
        let centreX = (bounds.Left + bounds.Right) / 2.0
        let centreY = (bounds.Top + bounds.Bottom) / 2.0

        centreX >= container.Left
        && centreX <= container.Right
        && centreY >= container.Top
        && centreY <= container.Bottom

    let private isFrontOfCamera (viewSpaceDepth: float<worldUnit>) =
        let positiveInfinity =
            LanguagePrimitives.FloatWithMeasure<worldUnit> Double.PositiveInfinity

        viewSpaceDepth > 0.0<worldUnit> && viewSpaceDepth <> positiveInfinity

    let private isFinite (value: float<'measure>) =
        let value = float value
        not (Double.IsNaN value || Double.IsInfinity value)

    let private layoutAt
        (projectedNodes: ProjectedNode seq)
        (placement: LabelPlacement)
        (node: ProjectedNode)
        : LabelLayout =
        let measuredLabelRect = node.LabelSize |> labelRect placement

        // TODO(#151): benchmark this quadratic occlusion scan in browser scenes
        // with 200+ nodes before considering a different algorithm.
        let hiddenByNearerNode =
            projectedNodes
            |> Seq.exists (fun nearerNode ->
                nearerNode.OcclusionDepth < node.OcclusionDepth
                && (measuredLabelRect
                    |> Option.exists (fun labelRect -> rectanglesOverlap labelRect nearerNode.Bounds)
                    || node.Bounds |> centreIsInside nearerNode.Bounds))

        {
            Placement = placement
            Visible =
                measuredLabelRect.IsSome
                && isFrontOfCamera node.ViewSpaceDepth
                && not hiddenByNearerNode
        }

    /// Derives one label layout from the frame's projected-node snapshot.
    let layoutLabel (projectedNodes: ProjectedNode seq) (node: ProjectedNode) : LabelLayout =
        let placement = node.Bounds |> place node.PixelsPerWorldUnit
        node |> layoutAt projectedNodes placement

    /// Returns no layout when the sphere intersects the near plane or cannot be projected.
    let layoutSphereLabel
        (projectedNodes: ProjectedNode seq)
        (node: ProjectedNode)
        (sphere: SphereProjection)
        : LabelLayout option =
        let depth = node.ViewSpaceDepth

        if
            not (isFinite depth)
            || not (isFinite sphere.CentreY)
            || not (isFinite sphere.Radius)
            || not (isFinite sphere.NearPlane)
            || not (isFinite sphere.FocalLength)
            || not (isFinite sphere.PrincipalY)
            || sphere.Radius <= 0.0<worldUnit>
            || sphere.NearPlane <= 0.0<worldUnit>
            || sphere.FocalLength <= 0.0<cssPixel>
            || depth - sphere.Radius <= sphere.NearPlane
        then
            None
        else
            // The tangent from the camera to the sphere gives its lowest projected point.
            let tangent =
                (depth * sphere.CentreY
                 - sphere.Radius
                   * sqrt (depth * depth + sphere.CentreY * sphere.CentreY - sphere.Radius * sphere.Radius))
                / (depth * depth - sphere.Radius * sphere.Radius)

            let bottom = sphere.PrincipalY - sphere.FocalLength * tangent
            let placement = placeAt bottom node.Bounds node.PixelsPerWorldUnit

            if isFinite placement.X && isFinite placement.Y && isFinite placement.Scale then
                node |> layoutAt projectedNodes placement |> Some
            else
                None
